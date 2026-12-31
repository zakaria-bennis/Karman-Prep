// Clerk, played for orders.live.test.ts. A file of its own: the kit loads code that loads Clerk.
import type { Played } from "./orders.live.kit";

/** Clerk: every account signs in, with its address verified, unless it is said here that it does not. */
export const clerkStandIn = (m: Played) => ({
  clerkClient: async () => ({
    users: {
      getUserList: async ({ userId }: { userId: string[] }) => ({
        data: userId
          .filter((id) => !m.closed.has(id))
          .map((id) => ({
            id,
            emailAddresses: [
              {
                emailAddress: `${id.split("_")[0]}@example.com`,
                verification: { status: m.unproven.has(id) ? "unverified" : "verified" },
              },
            ],
          })),
      }),
    },
  }),
});
