import { describe, expect, it } from "vitest";
import { buildContentSecurityPolicy } from "@/server/content-security-policy";

describe("style content security policy", () => {
  it("requires a nonce for inline style elements in production", () => {
    const directives = buildContentSecurityPolicy("test-nonce", false).split("; ");
    expect(directives).toContain("style-src 'self' 'nonce-test-nonce'");
    expect(directives).toContain("style-src-attr 'unsafe-inline'");
  });

  it("allows stylesheet injection for development tooling", () => {
    expect(buildContentSecurityPolicy("test-nonce", true).split("; ")).toContain(
      "style-src 'self' 'unsafe-inline'",
    );
  });
});
