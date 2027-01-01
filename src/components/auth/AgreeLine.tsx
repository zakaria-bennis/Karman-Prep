// Under every way to make an account: what it agrees to (Terms, section 1). The pages open beside this one, so
// nothing typed is lost. Its words are here and not in site-copy.ts: that file would come to the browser whole.
import { ROUTES } from "@/components/site/routes";

export function AgreeLine({ className }: { className: string }) {
  return (
    <p className={className}>
      By making an account, you agree to our{" "}
      <a href={ROUTES.terms} target="_blank" rel="noopener">
        Terms
      </a>{" "}
      and{" "}
      <a href={ROUTES.privacy} target="_blank" rel="noopener">
        Privacy Policy
      </a>
      .
    </p>
  );
}
