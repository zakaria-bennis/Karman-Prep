// While the questionnaire is read (page.tsx: the plan, the account, the test dates): its own frame, in
// the places the page draws them, with soft blocks where the words and answers will be (launch
// checklist, "Skeleton loaders on every loading state", 2026-12-10). The backdrop and the logo are the
// page's own, so they do not change when it arrives.
import Link from "next/link";
import { KarmanLogo } from "@/components/shared/KarmanLogo";
import AuthBackdrop from "@/components/shared/AuthBackdrop";

const bar = "block rounded-lg bg-ivory/10";

export default function Loading() {
  return (
    <div className="relative flex min-h-screen flex-col items-center overflow-hidden px-4 py-10">
      <AuthBackdrop />
      <Link href="/" className="relative z-10 mb-8" aria-label="Karman home">
        <KarmanLogo tone="app" className="h-16" />
      </Link>
      <div className="relative z-10 w-full max-w-xl" role="status" aria-label="Loading">
        <div className="mb-6 flex flex-col items-center gap-2 max-sm:gap-0">
          <i className={`${bar} h-4 w-28`} />
          <i className={`${bar} h-8 w-60 max-sm:mt-1`} />
          <i className={`${bar} mt-2 h-5 w-80 max-w-full max-sm:h-10`} />
        </div>
        <div className="mb-5 flex items-center justify-center gap-2">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="flex items-center gap-2">
              <i className="block h-7 w-7 rounded-full border border-ivory/10 bg-surface/[0.03]" />
              {i < 3 && <span className="h-px w-4 bg-surface/10" />}
            </span>
          ))}
        </div>
        <div className="rounded-3xl border border-ivory/10 bg-surface/[0.04] p-6 shadow-2xl backdrop-blur-md sm:p-8">
          <i className={`${bar} mb-4 h-4 w-48`} />
          <div className="grid gap-3">
            <i className={`${bar} h-12 w-full`} />
            <i className={`${bar} h-12 w-full`} />
            <i className={`${bar} h-12 w-full`} />
          </div>
          {/* Previous and Next */}
          <div className="mt-6 flex items-center justify-between">
            <i className={`${bar} h-9 w-24 opacity-30`} />
            <i className="block h-10 w-24 rounded-xl bg-ivory/10" />
          </div>
        </div>
      </div>
    </div>
  );
}
