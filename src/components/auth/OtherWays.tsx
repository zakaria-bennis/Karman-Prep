// The one quiet line under a page that makes a student's or a parent's account: a tutor and a school have
// pages of their own to start from (founder, 2026-12-31).
import { ROUTES } from "@/components/site/routes";
import { SITE } from "@/lib/marketing/site-copy";

export function OtherWays({ className, link }: { className: string; link?: string }) {
  return (
    <p className={className}>
      <a className={link} href={ROUTES.tutors}>
        {SITE["sign up tutor"]}
      </a>{" "}
      {SITE["sign up or"]}{" "}
      <a className={link} href={ROUTES.schools}>
        {SITE["sign up school"]}
      </a>
    </p>
  );
}
