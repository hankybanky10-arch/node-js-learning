const { randomUUID } = require("crypto");
const logger = require("../utils/logger");

const requestLogger = (req, res, next) => {
  const requestId = randomUUID();
  const startTime = process.hrtime.bigint();

  req.requestId = requestId;
  req.log = logger.child({ requestId });

  res.setHeader("X-Request-Id", requestId);

  res.on("finish", () => {
    const durationMs = Number(process.hrtime.bigint() - startTime) / 1e6;

    const logData = {
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      durationMs: Number(durationMs.toFixed(2)),
    };

    if (res.statusCode >= 500) {
      req.log.error(logData, "Request completed with server error");
    } else if (res.statusCode >= 400) {
      req.log.warn(logData, "Request completed with client error");
    } else {
      req.log.info(logData, "Request completed");
    }
  });

  next();
};

module.exports = requestLogger;
