/** "affiliate_tutor" as a person reads it. */
export const roleWords = (role: string) => {
  const w = role.replace("_", " ");
  return w.charAt(0).toUpperCase() + w.slice(1);
};
