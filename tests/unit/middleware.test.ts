import { NextRequest } from "next/server";
import { afterEach, expect, it, vi } from "vitest";
import { middleware } from "@/middleware";

const commit = "a".repeat(40);

afterEach(() => vi.unstubAllEnvs());

it("reports the commit from Railway on public responses", () => {
  vi.stubEnv("RAILWAY_GIT_COMMIT_SHA", commit);
  for (const path of ["/", "/api/health"]) {
    const request = new NextRequest(`https://www.stroysnab.tj${path}`, {
      headers: { "x-stroysnab-commit": "b".repeat(40) },
    });
    expect(middleware(request).headers.get("x-stroysnab-commit")).toBe(commit);
  }
});

it.each([undefined, "invalid", "a".repeat(39)])("omits unknown commits (%s)", (value) => {
  vi.stubEnv("RAILWAY_GIT_COMMIT_SHA", value);
  const request = new NextRequest("https://www.stroysnab.tj/");
  expect(middleware(request).headers.has("x-stroysnab-commit")).toBe(false);
});
