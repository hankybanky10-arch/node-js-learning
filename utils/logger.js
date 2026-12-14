require("../config/env");

const pino = require("pino");

const logger = pino({
  level:
    process.env.NODE_ENV === "test"
      ? "silent"
      : process.env.LOG_LEVEL || "info",

  base: {
    service: "node-js-learning-api",
  },

  redact: {
    paths: [
      "password",
      "password_hash",
      "token",
      "refreshToken",
      "accessToken",
      "authorization",
      "cookie",
      "set-cookie",
    ],
    censor: "[REDACTED]",
  },
});

module.exports = logger;
