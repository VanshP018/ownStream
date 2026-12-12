import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import type { Db } from "../db/client";
import { paymentConnections, type PaymentConnection } from "../db/schema";
import { MOCK_KEY_ID } from "./mock";
import { CredentialsError, type GatewayCredentials, type GatewayName, type PaymentGateway } from "./provider";
import type { SecretBox } from "./secrets";

export class ConnectionError extends Error {
  constructor(
    public statusCode: number,
    message: string,
  ) {
    super(message);
  }
}

export interface ResolvedConnection {
  row: PaymentConnection;
  gateway: PaymentGateway;
  creds: GatewayCredentials;
}

export interface ConnectionSummary {
  provider: GatewayName;
  keyId: string;
  mode: "test" | "live";
  connectedAt: Date;
  webhook: { url: string; secret: string; lastSeenAt: Date | null };
}

/** Creators' own gateway accounts: connect (validate + seal the keys), look up, disconnect. */
export class PaymentConnections {
  constructor(
    private db: Db,
    private gateways: ReadonlyMap<GatewayName, PaymentGateway>,
    private box: SecretBox,
    private apiUrl: string,
  ) {}

  /** Gateways creators can connect on this server (mock only outside production, or in DEMO_MODE). */
  available(): GatewayName[] {
    return [...this.gateways.keys()];
  }

  gateway(name: string): PaymentGateway | undefined {
    return this.gateways.get(name as GatewayName);
  }

  async get(creatorId: string): Promise<ResolvedConnection | null> {
    const [row] = await this.db.select().from(paymentConnections).where(eq(paymentConnections.creatorId, creatorId));
    return row ? this.resolve(row) : null;
  }

  /** Decrypts a stored connection. Null if its gateway isn't enabled on this server. */
  resolve(row: PaymentConnection): ResolvedConnection | null {
    const gateway = this.gateways.get(row.provider as GatewayName);
    if (!gateway) return null;
    return {
      row,
      gateway,
      creds: { keyId: row.keyId, keySecret: this.box.open(row.keySecretSealed), webhookSecret: this.box.open(row.webhookSecretSealed) },
    };
  }

  /** Checks the keys with the gateway, then stores them sealed. Replaces any previous connection. */
  async connect(creatorId: string, input: { provider: GatewayName; keyId?: string; keySecret?: string }): Promise<void> {
    const gateway = this.gateways.get(input.provider);
    if (!gateway) throw new ConnectionError(400, "That payment provider isn't available");

    const keyId = input.provider === "mock" ? MOCK_KEY_ID : input.keyId?.trim() ?? "";
    const keySecret = input.provider === "mock" ? randomBytes(24).toString("base64url") : input.keySecret?.trim() ?? "";
    if (!keyId || !keySecret) throw new ConnectionError(400, "Enter your Key ID and Key Secret");

    let mode: "test" | "live";
    try {
      ({ mode } = await gateway.checkCredentials(keyId, keySecret));
    } catch (err) {
      if (err instanceof CredentialsError) throw new ConnectionError(400, err.message);
      throw new ConnectionError(502, "Couldn't reach the payment provider to check your keys. Please try again in a minute.");
    }

    // Keep the webhook secret across reconnects to the same provider so an existing webhook keeps working.
    const [prev] = await this.db.select().from(paymentConnections).where(eq(paymentConnections.creatorId, creatorId));
    const webhookSecretSealed =
      prev && prev.provider === input.provider ? prev.webhookSecretSealed : this.box.seal(randomBytes(24).toString("base64url"));

    const values = {
      provider: input.provider,
      keyId,
      keySecretSealed: this.box.seal(keySecret),
      webhookSecretSealed,
      mode,
      connectedAt: new Date(),
      webhookSeenAt: prev && prev.provider === input.provider && prev.keyId === keyId ? prev.webhookSeenAt : null,
    };
    await this.db
      .insert(paymentConnections)
      .values({ creatorId, ...values })
      .onConflictDoUpdate({ target: paymentConnections.creatorId, set: values });
  }

  /** Forgets the keys. Tips still waiting for payment on this account can no longer be confirmed. */
  async disconnect(creatorId: string): Promise<void> {
    await this.db.delete(paymentConnections).where(eq(paymentConnections.creatorId, creatorId));
  }

  async markWebhookSeen(creatorId: string): Promise<void> {
    await this.db.update(paymentConnections).set({ webhookSeenAt: new Date() }).where(eq(paymentConnections.creatorId, creatorId));
  }

  /** What the dashboard shows. Never includes the key secret. */
  async summary(creatorId: string): Promise<ConnectionSummary | null> {
    const c = await this.get(creatorId);
    if (!c) return null;
    return {
      provider: c.gateway.name,
      keyId: c.row.keyId,
      mode: c.row.mode === "live" ? "live" : "test",
      connectedAt: c.row.connectedAt,
      webhook: {
        url: `${this.apiUrl}/api/webhooks/${c.gateway.name}/${creatorId}`,
        secret: c.creds.webhookSecret,
        lastSeenAt: c.row.webhookSeenAt,
      },
    };
  }
}
