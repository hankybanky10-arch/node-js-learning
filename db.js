
require("./config/env");

const { Pool } = require("pg");
const logger = require("./utils/logger");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,

  // Maximum number of simultaneous database connections
  max: 5,

  // Close idle connections after 30 seconds
  idleTimeoutMillis: 30000,

  // Wait up to 5 seconds when acquiring a connection
  connectionTimeoutMillis: 5000,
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
