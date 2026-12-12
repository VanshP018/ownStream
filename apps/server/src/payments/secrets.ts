import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Encrypts creators' gateway secrets at rest (AES-256-GCM). A database dump alone never reveals a key:
 * the encryption key lives only in the server's environment (PAYMENT_KEYS_SECRET).
 *
 * Format: "v1.<iv>.<tag>.<ciphertext>" (base64url parts).
 */
export class SecretBox {
  private key: Buffer;

  constructor(secret: string) {
    const raw = Buffer.from(secret, "base64");
    // Accept a proper 32-byte base64 key; anything else (dev defaults) is stretched with SHA-256.
    this.key = raw.length === 32 ? raw : createHash("sha256").update(secret).digest();
  }

  seal(plain: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key, iv);
    const ct = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
    return ["v1", iv, cipher.getAuthTag(), ct].map((p) => (typeof p === "string" ? p : p.toString("base64url"))).join(".");
  }

  /** Throws if the value was tampered with or sealed under another key. */
  open(sealed: string): string {
    const [v, iv, tag, ct] = sealed.split(".");
    if (v !== "v1" || !iv || !tag || ct === undefined) throw new Error("Unrecognised sealed secret");
    const decipher = createDecipheriv("aes-256-gcm", this.key, Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(ct, "base64url")), decipher.final()]).toString("utf8");
  }
}
