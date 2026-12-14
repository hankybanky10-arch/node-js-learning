
require("./config/env");

const { Pool } = require("pg");
const logger = require("./utils/logger");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

pool.on("error", (error) => {
  logger.error(
    {
      errorName: error.name,
      errorCode: error.code,
    },
    "Unexpected PostgreSQL pool error",
  );
});

pool.on("connect", () => {
  logger.info("PostgreSQL client connected");
});

module.exports = pool;
