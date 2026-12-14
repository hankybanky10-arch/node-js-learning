require("./config/env");

const { createClient } = require("redis");
const logger = require("./utils/logger");

const redisClient = createClient({
  url: process.env.REDIS_URL,
});

redisClient.on("error", (error) => {
  logger.error(
    {
      errorName: error.name,
      errorCode: error.code,
    },
    "Redis client error",
  );
});

redisClient.on("ready", () => {
  logger.info("Redis is ready");
});

redisClient.on("reconnecting", () => {
  logger.warn("Redis reconnecting");
});

redisClient.on("end", () => {
  logger.warn("Redis connection ended");
});

const connectRedis = async () => {
  if (!redisClient.isOpen) {
    await redisClient.connect();
  }

  logger.info("Redis connected successfully");
};

module.exports = {
  redisClient,
  connectRedis,
};
