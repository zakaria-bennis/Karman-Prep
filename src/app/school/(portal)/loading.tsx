// While a school page is read: the page's glass, quietly breathing, where its pieces will be.
import s from "../_portal/school.module.css";
import l from "../_portal/loading.module.css";

export default function Loading() {
  return (
    <div className={s.page} aria-busy="true" aria-label="Loading">
      <div className={s.head}>
        <span className={l.title} />
      </div>
      <div className={`${s.glass} ${l.block}`} style={{ height: 120 }} />
      <div className={s.cols}>
        <div className={`${s.glass} ${l.block}`} style={{ height: 320 }} />
        <div className={`${s.glass} ${l.block}`} style={{ height: 220 }} />
      </div>
    </div>
  );
}
