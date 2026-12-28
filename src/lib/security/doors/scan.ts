// Lists every door a browser can knock on (each export of a "use server" file, each method of a route
// under src/app/api) and says, from the code alone, whether it asks who is calling and whether it checks
// what it is given. It follows calls through this repository's own files, so a check made in a helper
// counts. Used by doors.test.ts; reads source files, so never import it from the app.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

export interface Door {
  /** "src/app/x/actions.ts#name" or "src/app/api/x/route.ts#POST" */
  id: string;
  /** the body, or something it calls, reads the caller's identity or a secret only the caller has */
  identity: boolean;
  /** the body, or something it calls, asks for an admin */
  admin: boolean;
  /** the body, or something it calls, parses input with a schema */
  parses: boolean;
  /** it takes anything from the browser: an action's arguments, a route's body, query or address */
  takesInput: boolean;
}

/** Calls that establish who is asking: the signed-in person, our scheduler, or a signed request. */
const IDENTITY = new Set([
  "safeAuth",
  "auth",
  "currentUser",
  "fromOurCron",
  "constructEvent",
  "constructEventAsync",
  "verifyWebhook",
]);
const ADMIN = new Set([
  "requireAdmin",
  "adminOrNull",
  "isRealAdmin",
  "requireRole",
  "fetchUserRole",
]);
const PARSES = new Set(["parse", "safeParse", "parseAsync", "safeParseAsync"]);
const METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);
const MAX_DEPTH = 6;

type Fn = ts.FunctionLikeDeclaration;
interface Module {
  file: string;
  source: ts.SourceFile;
  /** every named function, and every const that holds one (or wraps one in a call) */
  bodies: Map<string, ts.Node>;
  functions: Map<string, Fn>;
  /** local name to where it comes from */
  imports: Map<string, { from: string; name: string }>;
  exported: Map<string, string>;
  /** `export * from` */
  stars: string[];
}

export class DoorScan {
  private readonly modules = new Map<string, Module | null>();
  constructor(private readonly root: string) {}

  doors(): Door[] {
    const found: Door[] = [];
    for (const file of walk(path.join(this.root, "src"))) {
      if (!/\.tsx?$/.test(file) || /\.test\.tsx?$/.test(file) || file.includes("/secprobe/"))
        continue;
      const rel = path.relative(this.root, file);
      const isRoute = /^src\/app\/.*\/route\.tsx?$/.test(rel);
      if (!isRoute && !isActionFile(readFileSync(file, "utf8"))) continue;
      const mod = this.load(file);
      if (!mod) continue;
      for (const name of mod.exported.keys()) {
        if (isRoute && !METHODS.has(name)) continue;
        const target = this.resolve(mod, name, true);
        if (!target) {
          found.push({
            id: `${rel}#${name}`,
            identity: false,
            admin: false,
            parses: false,
            takesInput: true,
          });
          continue;
        }
        const fn = target.mod.functions.get(target.name);
        found.push({
          id: `${rel}#${name}`,
          identity: this.reaches(target.mod, target.name, IDENTITY),
          admin: this.reaches(target.mod, target.name, ADMIN),
          parses: this.reaches(target.mod, target.name, PARSES),
          takesInput: !fn || fn.parameters.length > 0,
        });
      }
    }
    return found.sort((a, b) => a.id.localeCompare(b.id));
  }

  /** Whether calling this function can lead to a call of one of these names. */
  private reaches(mod: Module, name: string, wanted: Set<string>): boolean {
    const seen = new Set<string>([`${mod.file}#${name}`]);
    let ring = [{ mod, name }];
    // nearest first, so a function is judged by the shortest way to it
    for (let depth = 0; ring.length && depth <= MAX_DEPTH; depth++) {
      const next: typeof ring = [];
      for (const at of ring) {
        const body = at.mod.bodies.get(at.name);
        if (!body) continue;
        const calls = calledNames(body);
        if (calls.some((c) => wanted.has(c.name))) return true;
        for (const c of calls) {
          const to = c.member ? null : this.resolve(at.mod, c.name, false);
          const key = to && `${to.mod.file}#${to.name}`;
          if (!to || !key || seen.has(key)) continue;
          seen.add(key);
          next.push(to);
        }
      }
      ring = next;
    }
    return false;
  }

  /** The function a name stands for, followed through imports and re-exports. */
  private resolve(
    mod: Module,
    name: string,
    fromExport: boolean,
    hops = 0
  ): { mod: Module; name: string } | null {
    if (hops > 6) return null;
    const local = fromExport ? (mod.exported.get(name) ?? null) : name;
    if (local && mod.bodies.has(local)) return { mod, name: local };
    const imported = local ? mod.imports.get(local) : undefined;
    if (imported) {
      const next = this.loadFrom(mod.file, imported.from);
      return next ? this.resolve(next, imported.name, true, hops + 1) : null;
    }
    if (fromExport)
      for (const star of mod.stars) {
        const next = this.loadFrom(mod.file, star);
        const hit = next && this.resolve(next, name, true, hops + 1);
        if (hit) return hit;
      }
    return null;
  }

  private loadFrom(file: string, spec: string): Module | null {
    const base = spec.startsWith("@/")
      ? path.join(this.root, "src", spec.slice(2))
      : spec.startsWith(".")
        ? path.resolve(path.dirname(file), spec)
        : null;
    if (!base) return null;
    for (const end of [".ts", ".tsx", "/index.ts", "/index.tsx"])
      if (existsSync(base + end)) return this.load(base + end);
    return null;
  }

  private load(file: string): Module | null {
    const known = this.modules.get(file);
    if (known !== undefined) return known;
    const source = ts.createSourceFile(
      file,
      readFileSync(file, "utf8"),
      ts.ScriptTarget.Latest,
      true,
      file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
    );
    const mod: Module = {
      file,
      source,
      bodies: new Map(),
      functions: new Map(),
      imports: new Map(),
      exported: new Map(),
      stars: [],
    };
    this.modules.set(file, mod);
    for (const s of source.statements) readStatement(mod, s);
    readLateImports(mod, source);
    return mod;
  }
}

function readStatement(mod: Module, s: ts.Statement): void {
  const isExport =
    ts.canHaveModifiers(s) &&
    (ts.getModifiers(s) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
  if (ts.isFunctionDeclaration(s) && s.body) {
    const name = s.name?.text ?? "default";
    mod.bodies.set(name, s);
    mod.functions.set(name, s);
    if (isExport) mod.exported.set(name, name);
  } else if (ts.isVariableStatement(s)) {
    for (const d of s.declarationList.declarations) {
      if (!ts.isIdentifier(d.name) || !d.initializer) continue;
      mod.bodies.set(d.name.text, d.initializer);
      if (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer))
        mod.functions.set(d.name.text, d.initializer);
      if (isExport) mod.exported.set(d.name.text, d.name.text);
    }
  } else if (ts.isImportDeclaration(s) && s.importClause && !s.importClause.isTypeOnly) {
    const from = (s.moduleSpecifier as ts.StringLiteral).text;
    if (s.importClause.name) mod.imports.set(s.importClause.name.text, { from, name: "default" });
    const named = s.importClause.namedBindings;
    if (named && ts.isNamedImports(named))
      for (const e of named.elements)
        mod.imports.set(e.name.text, { from, name: (e.propertyName ?? e.name).text });
  } else if (ts.isExportDeclaration(s) && !s.isTypeOnly) {
    const from = s.moduleSpecifier ? (s.moduleSpecifier as ts.StringLiteral).text : null;
    if (from && !s.exportClause) mod.stars.push(from);
    if (s.exportClause && ts.isNamedExports(s.exportClause))
      for (const e of s.exportClause.elements) {
        if (e.isTypeOnly) continue;
        const local = (e.propertyName ?? e.name).text;
        if (from) mod.imports.set(`export:${e.name.text}`, { from, name: local });
        mod.exported.set(e.name.text, from ? `export:${e.name.text}` : local);
      }
  }
}

/** `const { a, b: c } = await import("x")`, anywhere in the file. */
function readLateImports(mod: Module, node: ts.Node): void {
  if (
    ts.isVariableDeclaration(node) &&
    ts.isObjectBindingPattern(node.name) &&
    node.initializer &&
    ts.isAwaitExpression(node.initializer) &&
    ts.isCallExpression(node.initializer.expression) &&
    node.initializer.expression.expression.kind === ts.SyntaxKind.ImportKeyword
  ) {
    const from = node.initializer.expression.arguments[0];
    if (from && ts.isStringLiteral(from))
      for (const e of node.name.elements)
        if (ts.isIdentifier(e.name) && !mod.imports.has(e.name.text)) {
          const name = e.propertyName && ts.isIdentifier(e.propertyName) ? e.propertyName : e.name;
          mod.imports.set(e.name.text, { from: from.text, name: name.text });
        }
  }
  ts.forEachChild(node, (child) => readLateImports(mod, child));
}

/** Every name called in here, and every function handed on by name (a wrapper's argument). */
function calledNames(node: ts.Node): { name: string; member: boolean }[] {
  const names: { name: string; member: boolean }[] = [];
  const visit = (n: ts.Node): void => {
    if (ts.isCallExpression(n)) {
      if (ts.isIdentifier(n.expression)) names.push({ name: n.expression.text, member: false });
      if (ts.isPropertyAccessExpression(n.expression) && !isBuiltIn(n.expression.expression))
        names.push({ name: n.expression.name.text, member: true });
      for (const a of n.arguments)
        if (ts.isIdentifier(a)) names.push({ name: a.text, member: false });
    }
    ts.forEachChild(n, visit);
  };
  visit(node);
  return names;
}

/** JSON.parse and Date.parse read text; they do not check it. */
const isBuiltIn = (on: ts.Expression) =>
  ts.isIdentifier(on) && ["JSON", "Date", "path", "qs"].includes(on.text);

/** "use server" as the file's first statement (comments may stand above it). */
function isActionFile(text: string): boolean {
  return /^(?:\s|\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)*["']use server["']/.test(text);
}

function* walk(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else yield full;
  }
}
