import "server-only";
import { createHash } from "node:crypto";

/** The folder an account's chat pictures are kept in: always the same for one account. */
export const pictureFolder = (clerkId: string) =>
  `p_${createHash("sha256").update(`chat-media:${clerkId}`).digest("hex").slice(0, 40)}`;

/** Every folder an account may have, older pictures' included. */
export const pictureFolders = (clerkId: string) => [pictureFolder(clerkId), clerkId] as const;

/** Whether the path is in this account's own folder. The server signs a link for whoever reads the
 *  message, so a sender may only send what they uploaded themselves. */
export const isOwnPicture = (path: string, clerkId: string) =>
  pictureFolders(clerkId).some((folder) => path.startsWith(`${folder}/`));
