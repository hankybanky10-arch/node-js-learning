
require("../config/env");

const { Worker } = require("bullmq");
const logger = require("../utils/logger");

const redisUrl = new URL(process.env.REDIS_URL);

const connection = {
  host: redisUrl.hostname,
  port: Number(redisUrl.port || 6379),
  username: decodeURIComponent(redisUrl.username),
  password: decodeURIComponent(redisUrl.password),
  maxRetriesPerRequest: null,
  ...(redisUrl.protocol === "rediss:" ? { tls: {} } : {}),
};

const emailWorker = new Worker(
  "emailQueue",
  async (job) => {
    logger.info({ jobId: job.id }, "Email job processing started");

    await new Promise((resolve) => setTimeout(resolve, 2000));

    logger.info({ jobId: job.id }, "Email job processed successfully");

    return {
      success: true,
      email: job.data.email,
    };
  },
  { connection },
);

emailWorker.on("completed", (job) => {
  logger.info({ jobId: job.id }, "Email job completed");
});

emailWorker.on("failed", (job, error) => {
  logger.error(
    {
      jobId: job?.id,
      errorName: error.name,
    },
    "Email job failed",
  );
});

emailWorker.on("error", (error) => {
  logger.error(
    {
      errorName: error.name,
      errorCode: error.code,
    },
    "Email worker error",
  );
});

logger.info("Email worker started");

module.exports = emailWorker;
