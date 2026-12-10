// Where browsers send a Content-Security-Policy report: Sentry's security endpoint for this project,
// read from the public DSN (NEXT_PUBLIC_SENTRY_DSN, which already ships in every page).
//   https://<key>@<host>/<project>  ->  https://<host>/api/<project>/security/?sentry_key=<key>
// The reports show in Sentry beside the errors, so the report-only trial of the policy has something
// to read before it is switched to blocking. No DSN (local development, CI): no reports.

/**
 * @param {string | undefined} dsn
 * @returns {string} the report address, or "" when the DSN is missing or not in Sentry's shape
 */
export function cspReportUri(dsn) {
  try {
    const url = new URL(dsn ?? "");
    const project = url.pathname.replace(/^\/+|\/+$/g, "");
    if (url.protocol !== "https:" || !/^[a-f0-9]+$/i.test(url.username) || !/^\d+$/.test(project))
      return "";
    return `https://${url.host}/api/${project}/security/?sentry_key=${url.username}`;
  } catch {
    return "";
  }
}
