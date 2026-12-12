import type { Config } from "../config";
import { MockGateway } from "./mock";
import type { GatewayName, PaymentGateway } from "./provider";
import { RazorpayGateway } from "./razorpay";

export * from "./provider";
export { MockGateway } from "./mock";
export { ConnectionError, PaymentConnections, type ConnectionSummary, type ResolvedConnection } from "./connections";
export { SecretBox } from "./secrets";

/** Gateways creators can connect their accounts on. The mock one never exists in production (except DEMO_MODE). */
export function createGateways(config: Config): Map<GatewayName, PaymentGateway> {
  const gateways = new Map<GatewayName, PaymentGateway>();
  gateways.set("razorpay", new RazorpayGateway({ timeoutMs: config.gatewayTimeoutMs }));
  if (config.mockPayments) {
    gateways.set(
      "mock",
      new MockGateway({
        // Deliver simulated webhooks over loopback: same code path, no DNS/TLS hairpin through the proxy.
        apiUrl: `http://127.0.0.1:${config.port}`,
        webUrl: config.webUrl,
      }),
    );
  }
  return gateways;
}
