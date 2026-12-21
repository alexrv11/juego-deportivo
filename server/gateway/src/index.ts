import * as Sentry from "@sentry/node";

import Fastify from "fastify";
import cors from "@fastify/cors";
import { createPool } from "./infrastructure/config/database";
import { createContainer } from "./interfaces/container";
import { reserveRoute } from "./interfaces/http/routes/reserve.route";
import { debitRoute } from "./interfaces/http/routes/debit.route";
import { settleRoute } from "./interfaces/http/routes/settle.route";
import { cancelRoute } from "./interfaces/http/routes/cancel.route";
import { cashOutRoute } from "./interfaces/http/routes/cashout.route";
import { healthRoute } from "./interfaces/http/routes/health.route";
import { queryRoutes } from "./interfaces/http/routes/query.routes";
import { errorHandler } from "./interfaces/http/middleware/error-handler";

const PORT = Number(process.env.PORT) || 3001;

if (process.env.SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV || "development",
    tracesSampleRate: process.env.NODE_ENV === "production" ? 0.2 : 1.0,
  });
}

async function start() {
  const pool = createPool();
  await pool.query("SELECT 1");

  const container = await createContainer(pool);

  const app = Fastify({
    logger: {
      level: process.env.LOG_LEVEL || "info",
      transport:
        process.env.NODE_ENV === "development"
          ? { target: "pino-pretty" }
          : undefined,
    },
  });

  await app.register(cors, {
    origin: [
      "http://localhost:3000",
      "http://localhost:3002",
      "http://localhost:3003",
    ],
    methods: ["GET", "POST"],
  });

  app.setErrorHandler(errorHandler);

  await app.register(healthRoute);
  await app.register(queryRoutes(pool), { prefix: "/api" });
  await app.register(reserveRoute(container.reserveBetCommand), { prefix: "/api" });
  await app.register(debitRoute(container.confirmBetCommand), { prefix: "/api" });
  await app.register(settleRoute(container.settleBetCommand), { prefix: "/api" });
  await app.register(cancelRoute(container.cancelBetCommand), { prefix: "/api" });
  await app.register(cashOutRoute(container.cashOutBetCommand), { prefix: "/api" });

  await app.listen({ port: PORT, host: "0.0.0.0" });
  app.log.info(`Gateway running on port ${PORT}`);
}

start().catch((err) => {
  console.error("Failed to start gateway:", err);
  process.exit(1);
});
