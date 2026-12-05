import { afterEach, describe, expect, it, vi } from "vitest";
import { createTurnstileVerifier } from "./turnstile";

afterEach(() => vi.unstubAllGlobals());

describe("createTurnstileVerifier", () => {
  it("is a no-op when Turnstile isn't configured", async () => {
    expect(await createTurnstileVerifier(null)(undefined, "1.2.3.4")).toBe(true);
  });

  it("rejects a missing token without calling Cloudflare", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await createTurnstileVerifier("secret")(undefined, "1.2.3.4")).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("passes the secret, token and IP to siteverify and trusts only success:true", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: true })));
    vi.stubGlobal("fetch", fetchMock);
    expect(await createTurnstileVerifier("secret")("tok", "1.2.3.4")).toBe(true);
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toEqual({ secret: "secret", response: "tok", remoteip: "1.2.3.4" });

    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ success: false }))));
    expect(await createTurnstileVerifier("secret")("tok", "1.2.3.4")).toBe(false);
  });

  it("fails closed when Cloudflare is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("ECONNRESET"); }));
    expect(await createTurnstileVerifier("secret")("tok", "1.2.3.4")).toBe(false);
  });
});
