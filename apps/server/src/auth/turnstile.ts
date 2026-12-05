/**
 * Cloudflare Turnstile verification (bot / card-testing protection on the tip form).
 * https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
 */
export type VerifyHuman = (token: string | undefined, ip: string) => Promise<boolean>;

export function createTurnstileVerifier(secretKey: string | null): VerifyHuman {
  if (!secretKey) return async () => true; // disabled (dev, or explicitly opted out)
  return async (token, ip) => {
    if (!token || token.length > 2048) return false;
    try {
      const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal: AbortSignal.timeout(5_000),
        body: JSON.stringify({ secret: secretKey, response: token, remoteip: ip }),
      });
      const data = (await res.json()) as { success?: boolean };
      return data.success === true;
    } catch {
      // Fail closed: if Cloudflare is unreachable we'd rather block a tip than let a bot through.
      return false;
    }
  };
}
