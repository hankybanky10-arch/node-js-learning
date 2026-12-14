const { redisClient } = require("../redis");
const logger = require("../utils/logger");

const rateLimiter = (maxRequests = 5, windowSeconds = 60) => {
  return async (req, res, next) => {
    try {
      const key = `rate-limit:${req.ip}:${req.baseUrl}${req.path}`;

      const script = `
        local requests = redis.call("INCR", KEYS[1])

        if requests == 1 then
          redis.call("EXPIRE", KEYS[1], ARGV[1])
        end

        local ttl = redis.call("TTL", KEYS[1])

        return { requests, ttl }
      `;

      const result = await redisClient.eval(script, {
        keys: [key],
        arguments: [String(windowSeconds)],
      });

      const requests = Number(result[0]);
      const ttl = Number(result[1]);

      const remaining = Math.max(0, maxRequests - requests);

      res.set({
        "RateLimit-Limit": String(maxRequests),
        "RateLimit-Remaining": String(remaining),
        "RateLimit-Reset": String(Math.max(0, ttl)),
      });

      if (requests > maxRequests) {
        return res.status(429).json({
          status: "fail",
          message: "Too Many Requests. Try again later.",
        });
      }

      next();
    } catch (error) {
      (req.log || logger).error(
        {
          errorName: error.name,
          errorCode: error.code,
        },
        "Rate limiter failed",
      );

      return res.status(503).json({
        status: "error",
        message: "Service Temporarily Unavailable. Try again later.",
      });
    }
  };
};

module.exports = rateLimiter;
