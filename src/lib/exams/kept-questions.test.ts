// A school that hands in together reads its exam's questions once, not once a student. Invented questions.
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({
  gone: "",
  reads: [] as string[][],
  store: new Map<string, string>(),
}));
vi.mock("./questions", () => ({
  loadExamQuestions: async (ids: string[]) => {
    t.reads.push(ids);
    return new Map(
      ids.filter((id) => id !== t.gone).map((id) => [id, { engine: { id }, n: t.reads.length }])
    );
  },
}));
vi.mock("@/lib/cache/shared", () => ({
  readShared: async (name: string) => JSON.parse(t.store.get(name) ?? "null"),
  writeShared: async (name: string, value: unknown) =>
    void t.store.set(name, JSON.stringify(value)),
}));
import { KEPT_MS, forgetExamQuestions, keptExamQuestions } from "./kept-questions";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  forgetExamQuestions();
  t.store.clear();
  t.reads = [];
  t.gone = "";
});
afterEach(() => void vi.useRealTimers());

it("reads one exam's questions once, in whatever order, also for a fresh server", async () => {
  const first = await keptExamQuestions(["b", "a"]);
  expect([...first.keys()].sort()).toEqual(["a", "b"]);
  for (let n = 0; n < 20; n++) await keptExamQuestions(["a", "b"]);
  forgetExamQuestions();
  expect(await keptExamQuestions(["a", "b"])).toEqual(first);
  expect(t.reads).toHaveLength(1);
});

it("never gives one exam's questions for another's", async () => {
  await keptExamQuestions(["a", "b"]);
  expect([...(await keptExamQuestions(["a", "c"])).keys()]).toEqual(["a", "c"]);
  expect(t.reads).toHaveLength(2);
});

it("reads them anew after two minutes", async () => {
  await keptExamQuestions(["a"]);
  vi.setSystemTime(Date.now() + KEPT_MS);
  await keptExamQuestions(["a"]);
  expect(t.reads).toHaveLength(2);
});

it("does not keep a set with a question missing", async () => {
  t.gone = "b";
  expect((await keptExamQuestions(["a", "b"])).size).toBe(1);
  t.gone = "";
  expect((await keptExamQuestions(["a", "b"])).size).toBe(2);
});

it("holds only the last few sets in this server's memory", async () => {
  for (const id of ["a", "b", "c", "d", "e"]) await keptExamQuestions([id]);
  t.store.clear();
  await keptExamQuestions(["e"]);
  expect(t.reads).toHaveLength(5);
  await keptExamQuestions(["a"]);
  expect(t.reads).toHaveLength(6);
});
