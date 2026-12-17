// A school page that isn't there, or a class that isn't yours: one way back.
import { NotFoundPanel } from "../_portal/Missing";
import s from "../_portal/school.module.css";

export default function SchoolNotFound() {
  return (
    <div className={s.page}>
      <div className={s.head} />
      <NotFoundPanel />
    </div>
  );
}
