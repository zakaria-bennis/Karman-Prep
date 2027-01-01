/** Said on a device where the student went on after the section was handed in on another one: how many of its
 *  answers do not count. Nothing when all of them do. */
export const lateWords = (lost: number): string =>
  lost === 1
    ? " 1 answer on this device came after that and does not count."
    : lost > 1
      ? ` ${lost} answers on this device came after that and do not count.`
      : "";
