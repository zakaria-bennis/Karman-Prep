// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, waitFor } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, expect, it } from "vitest";
import { SERVER_NAME, useKeepFocus } from "./keepFocus";

afterEach(cleanup);

function Page() {
  const shell = useRef<HTMLDivElement>(null);
  useKeepFocus(shell, "homework");
  return (
    <div ref={shell}>
      <main>
        <h1>Homework</h1>
      </main>
    </div>
  );
}

it("the page's own name goes back over the one the server sends after it", async () => {
  render(<Page />);
  expect(document.title).toBe("Homework | Karman");
  document.title = `${SERVER_NAME} | Karman`;
  await waitFor(() => expect(document.title).toBe("Homework | Karman"));
});

it("watches for the name the portal's page really has", () => {
  const page = readFileSync(join(__dirname, "../page.tsx"), "utf8");
  expect(page).toContain(`metadata: Metadata = { title: "${SERVER_NAME}" }`);
});
