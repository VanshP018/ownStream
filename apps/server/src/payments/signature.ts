import { createHmac, timingSafeEqual } from "node:crypto";

export function hmacSha256Hex(secret: string, body: string): string {
  return createHmac("sha256", secret).update(body, "utf8").digest("hex");
}

/** Constant-time comparison of a received hex signature against the expected HMAC. */
export function verifyHmacSha256(secret: string, body: string, received: string | undefined): boolean {
  if (!received) return false;
  const expected = Buffer.from(hmacSha256Hex(secret, body), "hex");
  let got: Buffer;
  try {
    got = Buffer.from(received, "hex");
  } catch {
    return false;
  }
  return got.length === expected.length && timingSafeEqual(got, expected);
}

export function header(headers: Record<string, string | string[] | undefined>, name: string): string | undefined {
  const v = headers[name.toLowerCase()];
  return Array.isArray(v) ? v[0] : v;
}
