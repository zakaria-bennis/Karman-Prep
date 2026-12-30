import type { CreateEmailOptions, CreateEmailRequestOptions, Resend } from "resend";

/** A resolved provider promise is not necessarily an accepted email. */
export async function sendCheckedEmail(
  client: Resend,
  options: CreateEmailOptions,
  request?: CreateEmailRequestOptions
) {
  const result = await (request
    ? client.emails.send(options, request)
    : client.emails.send(options));
  if (result.error) {
    throw new Error(`Email provider rejected send: ${result.error.name}`, { cause: result.error });
  }
  if (!result.data?.id) throw new Error("Email provider did not confirm acceptance");
  return result;
}
