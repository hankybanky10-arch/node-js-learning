
require("./config/env");

const { validateEnv } = require("./config/env");
const logger = require("./utils/logger");

try {
  validateEnv();
} catch (error) {
  logger.fatal(
    {
      code: error.code,
      missingVariables: error.missingVariables,
    },
    "Environment configuration is invalid",
  );

  process.exit(1);
}

const app = require("./app");
const { connectRedis, redisClient } = require("./redis");
const pool = require("./db");
const emailQueue = require("./queues/emailQueue");

const PORT = Number(process.env.PORT) || 3000;
const SHUTDOWN_TIMEOUT = 15000;

let server;
let emailWorker;
let shutdownPromise;

const closeHttpServer = () => {
  return new Promise((resolve, reject) => {
    if (!server || !server.listening) {
      return resolve();
    }

    server.close((error) => {
      if (error) return reject(error);
      resolve();
    });
  });
};

const shutdown = (reason, exitCode = 0) => {
  if (shutdownPromise) return shutdownPromise;

  logger.info({ reason }, "Graceful shutdown started");
  process.exitCode = exitCode;

  const forceExitTimer = setTimeout(() => {
    logger.fatal("Graceful shutdown timed out. Forcing process exit");

    if (server) {
      server.closeAllConnections();
    }

    process.exit(1);
  }, SHUTDOWN_TIMEOUT);

  shutdownPromise = (async () => {
    const closeResource = async (name, closeFunction) => {
      try {
        await closeFunction();
        logger.info({ resource: name }, "Resource closed successfully");
      } catch (error) {
        process.exitCode = 1;

        logger.error(
          {
            resource: name,
            errorName: error.name,
            errorCode: error.code,
          },
          "Failed to close resource",
        );
      }
    };

    await closeResource("HTTP server", closeHttpServer);

    if (emailWorker) {
      await closeResource("Email Worker", () => emailWorker.close());
    }

    await closeResource("Email Queue", () => emailQueue.close());

    if (redisClient.isOpen) {
      await closeResource("Redis", () => redisClient.quit());
    }

    await closeResource("PostgreSQL", () => pool.end());

    clearTimeout(forceExitTimer);

    logger.info("Graceful shutdown completed");
  })();

  return shutdownPromise;
};

process.on("SIGINT", () => shutdown("SIGINT", 0));
process.on("SIGTERM", () => shutdown("SIGTERM", 0));

process.on("uncaughtException", (error) => {
  logger.fatal(
    { errorName: error.name, errorCode: error.code },
    "Uncaught exception",
  );

  shutdown("uncaughtException", 1);
});

process.on("unhandledRejection", (reason) => {
  logger.fatal(
    {
      reason:
        reason instanceof Error
          ? { name: reason.name, message: reason.message }
          : String(reason),
    },
    "Unhandled promise rejection",
  );

  shutdown("unhandledRejection", 1);
});

const startServer = async () => {
  try {
    try {
      await connectRedis();
    } catch (error) {
      logger.error(
        { errorName: error.name, errorCode: error.code },
        "Redis connection failed. Redis-dependent features may be unavailable",
      );
    }

    emailWorker = require("./queues/emailWorker");

    server = app.listen(PORT, "127.0.0.1", () => {
      logger.info(
        {
          port: PORT,
          address: server.address(),
          environment: process.env.NODE_ENV || "development",
        },
        "HTTP server started",
      );
    });

    server.on("error", (error) => {
      logger.fatal(
        { errorName: error.name, errorCode: error.code },
        "HTTP server error",
      );

      shutdown("HTTP server error", 1);
    });
  } catch (error) {
    logger.fatal(
      { errorName: error.name, errorCode: error.code },
      "Server startup failed",
    );

    await shutdown("Startup failure", 1);
  }
};

startServer();
