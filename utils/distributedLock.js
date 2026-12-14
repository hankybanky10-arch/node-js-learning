const { redisClient } = require("../redis");
const { randomUUID } = require("crypto");
const logger = require("./logger");

const acquireLock = async (lockName, ttlSeconds = 10) => {
  const lockKey = `lock:${lockName}`;
  const lockToken = randomUUID();

  const result = await redisClient.set(lockKey, lockToken, {
    NX: true,
    EX: ttlSeconds,
  });

  if (result !== "OK") {
    logger.warn({ lockName }, "Distributed lock is already held");

    return null;
  }

  return { lockKey, lockToken };
};

const releaseLock = async (lock) => {
  const script = `
    if redis.call("GET", KEYS[1]) == ARGV[1] then
      return redis.call("DEL", KEYS[1])
    end

    return 0
  `;

  return redisClient.eval(script, {
    keys: [lock.lockKey],
    arguments: [lock.lockToken],
  });
};

const withLock = async (lockName, callback, ttlSeconds = 10) => {
  const lock = await acquireLock(lockName, ttlSeconds);

  if (!lock) {
    throw new Error("Operation is already in progress");
  }

  try {
    return await callback();
  } finally {
    try {
      const released = await releaseLock(lock);

      if (released !== 1) {
        logger.warn(
          { lockName },
          "Distributed lock was not released because ownership was lost or it expired",
        );
      }
    } catch (error) {
      logger.error(
        {
          lockName,
          errorName: error.name,
          errorCode: error.code,
        },
        "Failed to release distributed lock",
      );
    }
  }
};

module.exports = {
  acquireLock,
  releaseLock,
  withLock,
};
