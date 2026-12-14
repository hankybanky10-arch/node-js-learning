
const dotenv = require("dotenv");
const path = require("path");

// Load local environment variables only outside Production.
if (process.env.NODE_ENV !== "production") {
  dotenv.config({
    path: path.resolve(process.cwd(), ".env.local"),
    quiet: true,
  });
}

const validateEnv = () => {
  const requiredVariables = [
    "DATABASE_URL",
    "REDIS_URL",
    "SESSION_SECRET",
    "JWT_SECRET",
  ];

  const missingVariables = requiredVariables.filter(
    (name) => !process.env[name] || !process.env[name].trim(),
  );

  if (missingVariables.length > 0) {
    const error = new Error(
      `Missing required environment variables: ${missingVariables.join(", ")}`,
    );

    error.code = "MISSING_ENV_VARIABLES";
    error.missingVariables = missingVariables;

    throw error;
  }

  if (!["redis:", "rediss:"].includes(new URL(process.env.REDIS_URL).protocol)) {
    throw new Error("REDIS_URL must use redis:// or rediss://");
  }
};

module.exports = {
  validateEnv,
};