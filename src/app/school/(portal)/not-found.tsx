// A school page that isn't there, or a class that isn't yours: one way back.
import Link from "next/link";
import { Empty, Panel } from "@/components/portal-kit/kit";
import { Art } from "../_portal/bits";
import { GO } from "../_portal/btn";
import s from "../_portal/school.module.css";

export default function SchoolNotFound() {
  return (
    <div className={s.page}>
      <div className={s.head} />
      <Panel label="Not found">
        <Empty art={<Art name="calm" />} title="Nothing here">
          This class or page isn&apos;t one of yours, or it was closed.
        </Empty>
        <div className={s.center}>
          <Link className={GO} href="/school">
            Back to Today
          </Link>
        </div>
      </Panel>
    </div>
  );
}
