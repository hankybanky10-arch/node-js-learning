require("./config/env");

const express = require("express");
const session = require("express-session");
const pgSession = require("connect-pg-simple")(session);
const helmet = require("helmet");
const swaggerUi = require("swagger-ui-express");

const swaggerDocument = require("./config/swagger");

const emailQueue = require("./queues/emailQueue");
const rateLimiter = require("./middleware/rateLimiter");
const requestLogger = require("./middleware/requestLogger");
const logger = require("./utils/logger");
const { withLock } = require("./utils/distributedLock");

const pool = require("./db");
const { redisClient } = require("./redis");

const app = express();

// Request Logging
app.use(requestLogger);

// Trust one reverse proxy in production.
if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

// Security Headers
app.use(helmet());

// Swagger Documentation - Development Only
if (process.env.NODE_ENV === "development") {
  app.use(
    "/api-docs",
    helmet.contentSecurityPolicy({
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:"],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        upgradeInsecureRequests: null,
      },
    }),
    swaggerUi.serve,
    swaggerUi.setup(swaggerDocument, {
      swaggerOptions: {
        persistAuthorization: true,
        displayRequestDuration: true,
        filter: true,
        tryItOutEnabled: true,
        docExpansion: "none",
      },
    }),
  );
}

// Body Parsing
app.use(express.json({ limit: "10kb" }));

// Session Configuration
app.use(
  session({
    store: new pgSession({
      pool,
      createTableIfMissing: true,
    }),
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 1000 * 60 * 60,
    },
  }),
);

// Liveness Check
app.get("/health/live", (req, res) => {
  res.status(200).json({
    status: "success",
    message: "Application Is Alive",
  });
});

// Readiness Check
app.get("/health/ready", async (req, res) => {
  const checks = await Promise.allSettled([
    pool.query("SELECT 1"),
    redisClient.ping(),
  ]);

  const dependencies = {
    database: checks[0].status === "fulfilled" ? "up" : "down",
    redis: checks[1].status === "fulfilled" ? "up" : "down",
  };

  const isReady = Object.values(dependencies).every(
    (status) => status === "up",
  );

  res.status(isReady ? 200 : 503).json({
    status: isReady ? "success" : "error",
    message: isReady
      ? "All Dependencies Are Ready"
      : "One Or More Dependencies Are Unavailable",
    dependencies,
  });
});

// Database Test
app.get("/db-test", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW()");
    res.json(result.rows);
  } catch (error) {
    req.log.error(
      { errorName: error.name, errorCode: error.code },
      "Database test failed",
    );

    res.status(500).json({
      status: "error",
      message: "Database Connection Failed",
    });
  }
});

// Rate Limit Test
app.get("/rate-limit-test", rateLimiter(5, 60), (req, res) => {
  res.json({
    status: "success",
    message: "Request Allowed",
  });
});

// Distributed Lock Test
app.get("/lock-test", async (req, res) => {
  try {
    const result = await withLock("test-operation", async () => {
      await new Promise((resolve) => setTimeout(resolve, 5000));
      return "Operation Completed Successfully";
    });

    res.json({
      status: "success",
      message: result,
    });
  } catch (error) {
    if (error.message === "Operation is already in progress") {
      return res.status(409).json({
        status: "fail",
        message: error.message,
      });
    }

    req.log.error(
      { errorName: error.name, errorCode: error.code },
      "Distributed lock test failed",
    );

    res.status(500).json({
      status: "error",
      message: "Internal Server Error",
    });
  }
});

// Session Test
app.get("/session-test", (req, res) => {
  req.session.testMessage = "Hello Sessions!";

  res.json({
    status: "success",
    message: "Session Created Successfully",
  });
});

// Routes
const productsRouter = require("./routes/products");
const purchasesRouter = require("./routes/purchases");
const usersRouter = require("./routes/users");

app.use("/products", productsRouter);
app.use("/purchases", purchasesRouter);
app.use("/users", usersRouter);

// Home Route
app.get("/", (req, res) => {
  res.send("Welcome to My Store API");
});

// Send Email Test
app.post("/send-email-test", async (req, res, next) => {
  try {
    const { email } = req.body || {};

    if (!email) {
      return res.status(400).json({
        status: "fail",
        message: "Email is required",
      });
    }

    const job = await emailQueue.add("sendWelcomeEmail", {
      email,
    });

    res.status(202).json({
      status: "success",
      message: "Email Job Added To Queue",
      jobId: job.id,
    });
  } catch (error) {
    next(error);
  }
});

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    status: "fail",
    message: "404 - Page Not Found",
  });
});

// Global Error Handler
app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  const statusCode =
    Number.isInteger(err.statusCode) &&
    err.statusCode >= 400 &&
    err.statusCode <= 599
      ? err.statusCode
      : 500;

  const logData = {
    errorName: err.name,
    errorCode: err.code,
    statusCode,
    requestId: req.requestId,
  };

  if (statusCode >= 500) {
    (req.log || logger).error(logData, "Request failed");
  } else {
    (req.log || logger).warn(logData, "Request rejected");
  }

  const isSafeClientError =
    err.isOperational === true && statusCode >= 400 && statusCode < 500;

  res.status(statusCode).json({
    status: statusCode >= 500 ? "error" : "fail",
    message: isSafeClientError ? err.message : "Internal Server Error",
  });
});

module.exports = app;
