// Which of a Clerk account's addresses is the account's email. Billing and school invites trust an
// account by its email, so an address nobody has proved they own is never taken over one they have.

interface ClerkEmailOwner {
  primaryEmailAddressId?: string | null;
  emailAddresses: {
    id?: string;
    emailAddress: string;
    verification?: { status: string } | null;
  }[];
}

const verified = (e: ClerkEmailOwner["emailAddresses"][number] | undefined) =>
  e?.verification?.status === "verified";

const primaryOf = (user: ClerkEmailOwner | null | undefined) =>
  user?.emailAddresses.find((e) => !!e.id && e.id === user.primaryEmailAddressId);

/** The account's primary email, only once Clerk has verified it; otherwise null. */
export function verifiedPrimaryEmail(user: ClerkEmailOwner | null | undefined): string | null {
  const primary = primaryOf(user);
  return primary && verified(primary) ? primary.emailAddress : null;
}

/** The email a new account's record keeps: its verified primary one, or else another verified one. An
 *  account with nothing verified yet keeps its primary address. "" when it has none at all. */
export function accountEmail(user: ClerkEmailOwner | null | undefined): string {
  const address =
    verifiedPrimaryEmail(user) ??
    user?.emailAddresses.find(verified)?.emailAddress ??
    primaryOf(user)?.emailAddress ??
    user?.emailAddresses[0]?.emailAddress;
  return address ?? "";
}
