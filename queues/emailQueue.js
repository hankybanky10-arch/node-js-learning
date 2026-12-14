require("../config/env");

const { Queue } = require("bullmq");

const redisUrl = new URL(process.env.REDIS_URL);

const connection = {
  host: redisUrl.hostname,
  port: Number(redisUrl.port || 6379),
  username: decodeURIComponent(redisUrl.username),
  password: decodeURIComponent(redisUrl.password),
  maxRetriesPerRequest: null,
  ...(redisUrl.protocol === "rediss:" ? { tls: {} } : {}),
};

const emailQueue = new Queue("emailQueue", {
  connection,
});

module.exports = emailQueue;
