// How to reach the person a row is about, as the last lines of its facts.
import { formatPhone } from "@/lib/marketing/lead-rules";

export function Reach({ email, phone }: { email: string | null; phone?: string | null }) {
  return (
    <>
      {phone && (
        <div>
          <dt>Phone</dt>
          <dd>
            <a href={`tel:${phone.replace(/[^\d+]/g, "")}`}>
              {phone.startsWith("+") ? phone : formatPhone(phone)}
            </a>
          </dd>
        </div>
      )}
      {email && (
        <div>
          <dt>Email</dt>
          <dd>
            <a href={`mailto:${email}`}>{email}</a>
          </dd>
        </div>
      )}
    </>
  );
}
