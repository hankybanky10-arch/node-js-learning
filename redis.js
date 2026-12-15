require("./config/env");

const { createClient } = require("redis");
const logger = require("./utils/logger");

const redisClient = createClient({
  url: process.env.REDIS_URL,

  // لا نضع أوامر الكاش في طابور انتظار أثناء انقطاع Redis
  disableOfflineQueue: true,

  socket: {
    connectTimeout: 5000,

    // إعادة المحاولة باستمرار مع زيادة وقت الانتظار تدريجيًا
    reconnectStrategy: (retries) => {
      const delay = Math.min(1000 * 2 ** retries, 10000);

      logger.warn({ retries, delay }, "Redis reconnect attempt");

      return delay;
    },
  },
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

redisClient.on("ready", async () => {
  logger.info("Redis is ready");

  try {
    // إبطال أي كاش قديم بعد عودة الاتصال
    const version = await redisClient.incr("products:list:version");

    logger.info(
      { version },
      "Products cache version updated after Redis connection",
    );
  } catch (error) {
    logger.error(
      { errorName: error.name, errorCode: error.code },
      "Failed to update products cache version",
    );
  }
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
};

module.exports = {
  redisClient,
  connectRedis,
};
