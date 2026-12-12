import { describe, expect, it } from "vitest";
import { redactUrl } from "./app";

describe("redactUrl", () => {
  it("removes overlay tokens from logged URLs", () => {
    expect(redactUrl("/ws?token=ovl_AbC123_-xyz")).toBe("/ws?token=ovl_[redacted]");
    expect(redactUrl("/api/overlay/ovl_AbC123_-xyz")).toBe("/api/overlay/ovl_[redacted]");
    expect(redactUrl("/api/c/someone/tips")).toBe("/api/c/someone/tips");
  });
});
