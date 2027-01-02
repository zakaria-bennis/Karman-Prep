// The payment page of a plan or a package: its sizes on a phone, and the keyboard.
import "../styles/pay-phone.css";
import "../styles/pay-wide.css";
import { PhoneKeys } from "@/components/auth/PhoneKeys";

export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PhoneKeys />
      {children}
    </>
  );
}
