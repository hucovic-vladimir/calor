import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { PHOTOS_URL } from "./photos.ts";

it("is allowed by the content security policy, for the page and the service worker", () => {
  const { globalHeaders } = JSON.parse(readFileSync("public/staticwebapp.config.json", "utf8"));
  const policy: string = globalHeaders["content-security-policy"];
  for (const directive of ["img-src", "connect-src"]) {
    const rule = policy.split("; ").find((part) => part.startsWith(directive));
    expect(rule?.split(" "), directive).toContain(new URL(PHOTOS_URL).origin);
  }
});
