/* A class's or a tutor's link opened by a new account nobody has asked yet: Get started asks who it is for, and the
 * answer goes back to that link. Only those two addresses, never text from elsewhere. */
const LINK = /^\/join\/(class\?code=[A-Z0-9-]{1,20}|[A-Za-z0-9-]{1,20})$/;

export const linkBack = (value: string | undefined): string | null =>
  value && LINK.test(value) ? value : null;

export const askFirst = (link: string): string =>
  linkBack(link) ? `/onboarding?link=${encodeURIComponent(link)}` : "/onboarding";
