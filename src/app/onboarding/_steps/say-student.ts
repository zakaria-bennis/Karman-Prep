/** "I'm the student", just tapped by a signed-in account: its record is made now, a student's. Never throws: the end of
 *  the flow says it once more. Sent to its end even when the page is left at once. */
export const sayStudent = (): Promise<void> =>
  fetch("/api/auth/sync-user", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role: "student", begun: true }),
    keepalive: true,
  }).then(
    () => {},
    () => {}
  );
