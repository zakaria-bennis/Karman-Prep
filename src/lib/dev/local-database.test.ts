import { describe, expect, it } from "vitest";
import { assertLocalDatabase, isLocalDatabaseUrl } from "./local-database";

describe("the local database guard", () => {
  it.each([
    "http://127.0.0.1:54321",
    "http://localhost:54321",
    "http://[::1]:54321",
    "http://host.docker.internal:54321",
    "http://karman.localhost:54321",
  ])("allows %s", (url) => {
    expect(isLocalDatabaseUrl(url)).toBe(true);
    expect(() => assertLocalDatabase(url)).not.toThrow();
  });

  it.each([
    "https://abcdefghijklmnop.supabase.co",
    "https://db.karmanprep.com",
    "https://localhost.example.com",
    "https://127.0.0.1.example.com",
    "http://user:pw@localhost:54321",
    "postgres://localhost:5432",
    "localhost:54321",
    "",
    undefined,
    null,
  ])("refuses %s", (url) => {
    expect(isLocalDatabaseUrl(url)).toBe(false);
    expect(() => assertLocalDatabase(url)).toThrow(/local database only/);
  });
});
