// Sends one file straight to private storage, with how far it has got. fetch cannot report that, so this is
// an XMLHttpRequest. Browser only.
import { applicationUpload } from "@/app/(site)/teach/actions";
import { fileProblem, plainType, type ApplyFile } from "@/lib/apply/rules";
import type { Own } from "@/lib/apply/store";
import { SITE } from "@/lib/marketing/site-copy";

const put = (url: string, file: Blob, type: string, step: (part: number) => void) =>
  new Promise<boolean>((done) => {
    const x = new XMLHttpRequest();
    x.open("PUT", url);
    x.setRequestHeader("content-type", type);
    x.upload.onprogress = (e) => e.lengthComputable && step(e.loaded / e.total);
    x.onload = () => done(x.status >= 200 && x.status < 300);
    x.onerror = x.onabort = () => done(false);
    x.send(file);
  });

/** "" when it arrived, otherwise what to tell the applicant. */
export async function sendFile(
  own: Own,
  kind: ApplyFile,
  file: Blob,
  step: (part: number) => void
): Promise<string> {
  const type = plainType(file.type);
  const problem = fileProblem(kind, { size: file.size, type });
  if (problem) return problem;
  step(0);
  const link = await applicationUpload(own, { kind, size: file.size, type }).catch(() => null);
  if (!link) return navigator.onLine ? SITE["form error server"] : SITE["form error network"];
  if (!link.ok) {
    if ("fields" in link) return link.fields[kind] ?? SITE["form error server"];
    return failure(link.error);
  }
  if (await put(link.url, file, type, step)) return "";
  return "The upload stopped before it finished. Check your connection and try again.";
}

/** What went wrong with the whole application, in words. */
export const failure = (error: "server" | "many" | "gone"): string =>
  error === "many"
    ? "That was a lot of tries in a minute. Wait a moment, then try again."
    : error === "gone"
      ? "This application was already sent, or was opened in another tab. Refresh the page to start again."
      : SITE["form error server"];
