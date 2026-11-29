// A school page that isn't there, or a class that isn't yours: one way back.
import Link from "next/link";
import s from "../_portal/school.module.css";
import { Empty } from "../_portal/bits";

export default function SchoolNotFound() {
  return (
    <div className={s.page}>
      <div className={s.head} />
      <section className={`${s.glass} ${s.roomy}`}>
        <Empty
          art="calm"
          title="Nothing here"
          action={
            <Link className={s.go} href="/school">
              Back to Today
            </Link>
          }
        >
          This class or page isn&apos;t one of yours, or it was closed.
        </Empty>
      </section>
    </div>
  );
}
