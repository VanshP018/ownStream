import type { FastifyInstance } from "fastify";
import { eq } from "drizzle-orm";
import { z } from "zod";
import type { AppContext } from "../app";
import { creators, tips } from "../db/schema";
import { MockGateway } from "../payments";

/** Mock gateway checkout endpoints. Only registered when the mock gateway is enabled (never in production). */
export async function devRoutes(app: FastifyInstance, ctx: AppContext) {
  const mock = ctx.connections.gateway("mock");
  if (!(mock instanceof MockGateway)) return;

  const tipFor = async (orderId: string) => {
    const [row] = await ctx.db
      .select({ tipId: tips.id, creatorId: tips.creatorId, handle: creators.handle, displayName: creators.displayName })
      .from(tips)
      .innerJoin(creators, eq(creators.id, tips.creatorId))
      .where(eq(tips.gatewayOrderId, orderId));
    return row;
  };

  app.get<{ Params: { orderId: string } }>("/api/dev/orders/:orderId", async (req, reply) => {
    const order = mock.getOrder(req.params.orderId);
    if (!order) return reply.code(404).send({ error: "Unknown order (server restarted? mock orders live in memory)" });
    const row = await tipFor(order.orderId);
    return { ...order, tipId: row?.tipId, handle: row?.handle, displayName: row?.displayName };
  });

  app.post<{ Params: { orderId: string } }>("/api/dev/orders/:orderId/pay", async (req, reply) => {
    const body = z
      .object({ outcome: z.enum(["success", "fail"]), deliverWebhook: z.boolean().default(true) })
      .safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: "Invalid input" });
    const row = await tipFor(req.params.orderId);
    if (!row) return reply.code(404).send({ error: "Unknown order" });
    // The simulated webhook is signed with the creator's own webhook secret, like a real one.
    const conn = body.data.deliverWebhook ? await ctx.connections.get(row.creatorId) : null;
    await mock.simulatePayment(
      req.params.orderId,
      body.data.outcome,
      conn ? { creatorId: row.creatorId, webhookSecret: conn.creds.webhookSecret } : null,
    );
    return { ok: true };
  });
}
