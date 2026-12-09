// A route handler has no error screen: a throw there is a bare, empty 500. When the account could not
// be read (src/lib/auth/account-read.ts), the route answers 503 with the same body its screen already
// shows for a failure, so the screen's own words and retry run.
import { NextResponse } from "next/server";
import { AccountReadError } from "./account-read";

export async function unlessAccountUnread(
  handle: () => Promise<Response>,
  failure: Record<string, unknown>
): Promise<Response> {
  try {
    return await handle();
  } catch (error) {
    if (error instanceof AccountReadError) return NextResponse.json(failure, { status: 503 });
    throw error;
  }
}
