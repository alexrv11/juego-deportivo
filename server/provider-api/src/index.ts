import Fastify from "fastify";
import { reserveRoute } from "./routes/reserve";
import { debitRoute } from "./routes/debit";
import { settleRoute } from "./routes/settle";
import { cancelRoute } from "./routes/cancel";
import { dbPlugin } from "./plugins/db";

const PORT = Number(process.env.PORT) || 3001;

async function start() {
  const app = Fastify({
    logger: {
      level: process.env.LOG_LEVEL || "info",
      transport:
        process.env.NODE_ENV === "development"
          ? { target: "pino-pretty" }
          : undefined,
    },
  });

  await app.register(dbPlugin);

  await app.register(reserveRoute, { prefix: "/api/provider" });
  await app.register(debitRoute, { prefix: "/api/provider" });
  await app.register(settleRoute, { prefix: "/api/provider" });
  await app.register(cancelRoute, { prefix: "/api/provider" });

  app.get("/health", async () => ({ status: "ok", timestamp: new Date().toISOString() }));

  await app.listen({ port: PORT, host: "0.0.0.0" });
  app.log.info(`Provider API running on port ${PORT}`);
}

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
