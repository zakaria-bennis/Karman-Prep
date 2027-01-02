// While the server reads this portal (page.tsx): its frame, never a blank screen (DESIGN.md 12).
import { PortalLoading } from "@/components/portal-kit/PortalLoading";

export default function Loading() {
  return <PortalLoading of="parent" />;
}
