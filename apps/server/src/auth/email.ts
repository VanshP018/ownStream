import type { Config } from "../config";

export type SendLoginCode = (email: string, code: string) => Promise<void>;

/**
 * Login-code delivery. Production uses Resend's HTTP API (no SDK needed);
 * dev prints the code to the server log.
 */
export function createLoginCodeSender(
  config: Config,
  log: { info: (o: object, m?: string) => void },
): SendLoginCode {
  if (config.email.provider === "log") {
    return async (email, code) => log.info({ email, code }, "login code (dev: not emailed)");
  }
  const { apiKey, from } = config.email;
  return async (email, code) => {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        from,
        to: [email],
        subject: `${code} is your OwnStream login code`,
        text: `Your OwnStream login code is ${code}\n\nIt expires in 10 minutes. If you didn't request it, you can ignore this email.`,
        html: `<p>Your OwnStream login code is</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${code}</p><p style="color:#666">It expires in 10 minutes. If you didn't request it, you can ignore this email.</p>`,
      }),
    });
    if (!res.ok) throw new Error(`Email send failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  };
}
