import type { FastifyInstance } from "fastify";
import { eq } from "drizzle-orm";
import { z } from "zod";
import type { AppContext } from "../app";
import { creators, tips } from "../db/schema";
import { MockProvider } from "../payments";

/** Mock gateway checkout endpoints. Only registered when PAYMENT_PROVIDER=mock (never in production). */
export async function devRoutes(app: FastifyInstance, ctx: AppContext) {
  const provider = ctx.provider;
  if (!(provider instanceof MockProvider)) return;

  app.get<{ Params: { orderId: string } }>("/api/dev/orders/:orderId", async (req, reply) => {
    const order = provider.getOrder(req.params.orderId);
    if (!order) return reply.code(404).send({ error: "Unknown order (server restarted? mock orders live in memory)" });
    const [row] = await ctx.db
      .select({ tipId: tips.id, handle: creators.handle, displayName: creators.displayName })
      .from(tips)
      .innerJoin(creators, eq(creators.id, tips.creatorId))
      .where(eq(tips.gatewayOrderId, order.orderId));
    return { ...order, ...row };
  });

  app.post<{ Params: { orderId: string } }>("/api/dev/orders/:orderId/pay", async (req, reply) => {
    const body = z
      .object({ outcome: z.enum(["success", "fail"]), deliverWebhook: z.boolean().default(true) })
      .safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: "Invalid input" });
    await provider.simulatePayment(req.params.orderId, body.data.outcome, body.data.deliverWebhook);
    return { ok: true };
  });
}
