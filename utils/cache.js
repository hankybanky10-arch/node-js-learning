const { redisClient } = require("../redis");

// قراءة البيانات من Redis
const getCache = async (key) => {
  try {
    const data = await redisClient.get(key);

    console.log("CACHE GET:", key, data === null ? "MISS" : "HIT");

    if (data === null) {
      return null;
    }

    return JSON.parse(data);
  } catch (error) {
    console.error("Redis Get Error:", error.message);
    return null;
  }
};

// قراءة إصدار الكاش
const getCacheVersion = async (key) => {
  try {
    const version = await redisClient.get(`${key}:version`);

    return version ?? "0";
  } catch (error) {
    console.error("Redis Version Error:", error.message);
    return null;
  }
};

// حفظ البيانات بشرط عدم تغير إصدار الكاش
const setCacheIfVersionMatches = async (
  key,
  data,
  version,
  ttl = 60,
  cacheKey = key,
) => {
  try {
    const script = `
      local currentVersion = redis.call("GET", KEYS[1]) or "0"

      if currentVersion == ARGV[1] then
        redis.call("SET", KEYS[2], ARGV[2], "EX", ARGV[3])
        return 1
      end

      return 0
    `;

    const result = await redisClient.eval(script, {
      keys: [`${key}:version`, cacheKey],
      arguments: [version, JSON.stringify(data), String(ttl)],
    });

    console.log("CACHE CONDITIONAL SET:", cacheKey, "RESULT:", result);

    return result === 1;
  } catch (error) {
    console.error("Redis Set Error:", error.message);
    return false;
  }
};

// زيادة الإصدار وإبطال الكاش
const deleteCache = async (key) => {
  try {
    const script = `
      local version = redis.call("INCR", KEYS[1])
      redis.call("DEL", KEYS[2])
      return version
    `;

    const result = await redisClient.eval(script, {
      keys: [`${key}:version`, key],
      arguments: [],
    });

    console.log("CACHE INVALIDATED:", key, "VERSION:", result);

    return true;
  } catch (error) {
    console.error("Redis Delete Error:", error.message);
    return false;
  }
};

module.exports = {
  getCache,
  getCacheVersion,
  setCacheIfVersionMatches,
  deleteCache,
};
