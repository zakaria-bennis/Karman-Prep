// Reserve a seat, its payment and the welcome after it: their sizes on a phone, and the keyboard.
import "../styles/pay-phone.css";
import "../styles/pay-wide.css";
import { PhoneKeys } from "@/components/auth/PhoneKeys";

export default function ReserveLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PhoneKeys />
      {children}
    </>
  );
}
