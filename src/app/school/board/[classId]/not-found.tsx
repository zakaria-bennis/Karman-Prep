// A classroom screen for a class that isn't yours, or was closed: the school portal's own words and way back,
// on its landscape (this page sits outside the portal's frame).
import BoardFrame from "../../_portal/BoardFrame";
import { NotFoundPanel } from "../../_portal/Missing";

export default function NotFound() {
  return (
    <BoardFrame back="/school">
      <NotFoundPanel />
    </BoardFrame>
  );
}
