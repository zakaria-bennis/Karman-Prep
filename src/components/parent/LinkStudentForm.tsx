/* The parent types the code from their student's invite (the email, or the student's Settings). */
import { Cta } from "@/components/portal";
import { linkStudentWithCodeAction } from "@/app/dashboard/parent/actions";

/** `quiet` when the screen's one main button is something else (the "Send the link" button). */
export function LinkStudentForm({
  label = "Link student",
  quiet = false,
}: {
  label?: string;
  quiet?: boolean;
}) {
  return (
    <form action={linkStudentWithCodeAction} className="kp-form">
      <label className="kp-field">
        <span>Code from your student</span>
        <input
          className="kp-input"
          name="code"
          required
          maxLength={20}
          autoComplete="off"
          autoCapitalize="characters"
          placeholder="K7Q2-MP4X"
        />
      </label>
      <div>
        {quiet ? (
          <button className="kp-textbtn" type="submit">
            {label}
          </button>
        ) : (
          <Cta type="submit">{label}</Cta>
        )}
      </div>
    </form>
  );
}
