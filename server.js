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

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "127.0.0.1";
const SHUTDOWN_TIMEOUT = 15000;

let server;
let emailWorker;
let emailQueue;
let emailInfrastructurePromise;
let shutdownPromise;

const startEmailInfrastructure = async () => {
  if (!redisClient.isReady) return;

  if (emailWorker || emailInfrastructurePromise) return;

  emailInfrastructurePromise = (async () => {
    try {
      emailQueue = require("./queues/emailQueue");
      emailWorker = require("./queues/emailWorker");

      logger.info("Email infrastructure started");
    } catch (error) {
      logger.error(
        {
          errorName: error.name,
          errorCode: error.code,
        },
        "Email infrastructure failed to start",
      );
    }
  })();

  try {
    await emailInfrastructurePromise;
  } finally {
    emailInfrastructurePromise = null;
  }
};

// تشغيل الـ Email Worker عند جاهزية Redis أو عودته
redisClient.on("ready", () => {
  startEmailInfrastructure();
});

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

    if (emailQueue) {
      await closeResource("Email Queue", () => emailQueue.close());
    }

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
    {
      errorName: error.name,
      errorCode: error.code,
    },
    "Uncaught exception",
  );

  shutdown("uncaughtException", 1);
});

process.on("unhandledRejection", (reason) => {
  logger.fatal(
    {
      reason:
        reason instanceof Error
          ? {
              name: reason.name,
              message: reason.message,
            }
          : String(reason),
    },
    "Unhandled promise rejection",
  );

  shutdown("unhandledRejection", 1);
});

const startServer = () => {
  // الاتصال بـ Redis في الخلفية، بدون تعطيل تشغيل الـ API
  connectRedis().catch((error) => {
    logger.error(
      {
        errorName: error.name,
        errorCode: error.code,
      },
      "Redis connection failed. API will continue without Redis",
    );
  });

  // تشغيل HTTP Server دون انتظار Redis
  server = app.listen(PORT, HOST, () => {
    logger.info(
      {
        port: PORT,
        host: HOST,
        address: server.address(),
        environment: process.env.NODE_ENV || "development",
      },
      "HTTP server started",
    );
  });

  server.on("error", (error) => {
    logger.fatal(
      {
        errorName: error.name,
        errorCode: error.code,
      },
      "HTTP server error",
    );

    shutdown("HTTP server error", 1);
  });
};

startServer();
