// While a school page is read: the page's glass, quietly breathing, where its pieces will be.
import { glass } from "@/components/portal-kit/kit";
import { LoadingLogo } from "@/components/shared/LoadingLogo";
import s from "../_portal/school.module.css";
import l from "../_portal/loading.module.css";

export default function Loading() {
  return (
    <div className={s.page} aria-busy="true">
      <div className={s.head} data-wait-fade>
        <span className={l.title} />
      </div>
      <div className={`${glass} ${l.block}`} style={{ height: 120 }} data-wait-fade />
      <div className={s.duo} data-wait-fade>
        <div className={`${glass} ${l.block}`} style={{ height: 320 }} />
        <div className={`${glass} ${l.block}`} style={{ height: 220 }} />
      </div>
      <LoadingLogo />
    </div>
  );
}
