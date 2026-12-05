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
    apiUrl: config.apiUrl,
    webUrl: config.webUrl,
  });
}
