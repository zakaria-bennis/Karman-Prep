// What the intake shows while the server reads the SAT dates and who this is (page.tsx): its welcome's own
// places, empty. The fox's place, two soft lines where his words go and the button's place, the sizes
// the welcome draws (Guide.tsx, OnboardingClient.tsx), so nothing moves when it arrives. The landscape
// behind is already flying. Soft blocks of the words' colour, as the portal's loading panels have
// (TabSkeleton.tsx); nothing pulses. No hooks: the server draws it.
export function IntakeWaiting() {
  return (
    <div className="ob" role="status" aria-label="Loading">
      <div className="ob-in">
        <div className="rs-start">
          <div className="ob-moment">
            <div>
              <span style={{ display: "block", width: 132, height: 141 }} />
            </div>
            <p className="ob-say ob-wait" aria-hidden="true">
              <i style={{ width: "18em" }} />
              <i style={{ width: "11em" }} />
            </p>
          </div>
          <div className="ob-go" aria-hidden="true">
            <span className="btn" data-wait>
              <span className="lb">&nbsp;</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
