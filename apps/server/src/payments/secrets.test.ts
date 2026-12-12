import { describe, expect, it } from "vitest";
import { SecretBox } from "./secrets";

const key = Buffer.alloc(32, 1).toString("base64");

describe("SecretBox", () => {
  it("round-trips, and never stores the plaintext", () => {
    const box = new SecretBox(key);
    const sealed = box.seal("rzp_secret_value");
    expect(sealed).not.toContain("rzp_secret_value");
    expect(box.open(sealed)).toBe("rzp_secret_value");
  });

  it("uses a fresh IV each time", () => {
    const box = new SecretBox(key);
    expect(box.seal("x")).not.toBe(box.seal("x"));
  });

  it("refuses tampered values and values sealed under another key", () => {
    const box = new SecretBox(key);
    const sealed = box.seal("secret");
    const parts = sealed.split(".");
    parts[3] = Buffer.from("tampered").toString("base64url");
    expect(() => box.open(parts.join("."))).toThrow();
    expect(() => new SecretBox(Buffer.alloc(32, 2).toString("base64")).open(sealed)).toThrow();
  });
});
