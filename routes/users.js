const express = require("express");
const router = express.Router();

const {
  register,
  login,
  refresh,
  logout,
  loginWithSession,
  logoutSession,
  getMe,
  getAdminDashboard,
} = require("../controllers/usersController");

const { protect, restrictTo } = require("../middlewares/authMiddleware");

const { protectSession } = require("../middlewares/sessionMiddleware");

const rateLimiter = require("../middleware/rateLimiter");

const {
  validateRegister,
  validateLogin,
} = require("../middlewares/usersValidation");

const loginLimiter = rateLimiter(5, 15 * 60);

const refreshLimiter = rateLimiter(20, 15 * 60);

// Register
router.post("/register", validateRegister, register);

// JWT Login
router.post("/login", loginLimiter, validateLogin, login);

// Refresh Token
router.post("/refresh", refreshLimiter, refresh);

// JWT Logout
router.post("/logout", logout);

// Session Login
router.post("/login-session", loginLimiter, validateLogin, loginWithSession);

// Session Protected Routes
router.get("/me-session", protectSession, getMe);
router.post("/logout-session", protectSession, logoutSession);

// JWT Protected Routes
router.get("/me", protect, getMe);
router.get("/admin", protect, restrictTo("admin"), getAdminDashboard);

// Session Admin Route
router.get(
  "/admin-session",
  protectSession,
  restrictTo("admin"),
  getAdminDashboard,
);

module.exports = router;
