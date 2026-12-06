import type { Config } from "../config";
import { MockProvider } from "./mock";
import type { PaymentProvider } from "./provider";
import { RazorpayProvider } from "./razorpay";

export * from "./provider";
export { MockProvider } from "./mock";

export function createPaymentProvider(config: Config): PaymentProvider {
  if (config.provider === "razorpay") {
    const rz = config.razorpay!;
    return new RazorpayProvider({ ...rz, brandName: "OwnStream", timeoutMs: config.gatewayTimeoutMs });
  }
  return new MockProvider({
    webhookSecret: config.mockWebhookSecret,
    // Deliver simulated webhooks over loopback: same code path, no DNS/TLS hairpin through the proxy.
    apiUrl: `http://127.0.0.1:${config.port}`,
    webUrl: config.webUrl,
  });
}
