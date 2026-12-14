const {
  registerUser,
  loginUser,
  authenticateUser,
  refreshAccessToken,
  logoutRefreshToken,
} = require("../services/usersService");

const REFRESH_COOKIE_NAME = "refreshToken";

const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/users",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

// قراءة Refresh Token من Cookie
const getRefreshTokenFromCookie = (req) => {
  const cookies = req.headers.cookie || "";

  const cookie = cookies
    .split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith(`${REFRESH_COOKIE_NAME}=`));

  if (!cookie) {
    return null;
  }

  try {
    return decodeURIComponent(cookie.slice(REFRESH_COOKIE_NAME.length + 1));
  } catch {
    return null;
  }
};

// Register
const register = async (req, res) => {
  const { name, email, password } = req.body;

  const newUser = await registerUser(name, email, password);

  res.status(201).json({
    status: "success",
    message: "User Registered Successfully",
    data: {
      user: newUser,
    },
  });
};

// JWT Login
const login = async (req, res) => {
  const { email, password } = req.body;

  const result = await loginUser(email, password, {
    userAgent: req.get("user-agent"),
    ipAddress: req.ip,
  });

  res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, REFRESH_COOKIE_OPTIONS);

  res.set("Cache-Control", "no-store");

  res.status(200).json({
    status: "success",
    message: "Login Successful",
    data: {
      user: result.user,
      token: result.token,
    },
  });
};

// Refresh Access Token
const refresh = async (req, res) => {
  const oldRefreshToken = getRefreshTokenFromCookie(req);

  const result = await refreshAccessToken(oldRefreshToken, {
    userAgent: req.get("user-agent"),
    ipAddress: req.ip,
  });

  res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, REFRESH_COOKIE_OPTIONS);

  res.set("Cache-Control", "no-store");

  res.status(200).json({
    status: "success",
    message: "Token Refreshed Successfully",
    data: {
      user: result.user,
      token: result.token,
    },
  });
};

// Logout باستخدام Refresh Token
const logout = async (req, res) => {
  const refreshToken = getRefreshTokenFromCookie(req);

  await logoutRefreshToken(refreshToken);

  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/users",
  });

  res.set("Cache-Control", "no-store");

  res.status(200).json({
    status: "success",
    message: "Logged Out Successfully",
  });
};

// Login باستخدام Sessions
const loginWithSession = async (req, res, next) => {
  const { email, password } = req.body;

  const user = await authenticateUser(email, password);

  req.session.regenerate((err) => {
    if (err) return next(err);

    req.session.user = user;

    req.session.save((err) => {
      if (err) return next(err);

      res.status(200).json({
        status: "success",
        message: "Session Login Successful",
        data: {
          user,
        },
      });
    });
  });
};

// Get Current User
const getMe = (req, res) => {
  res.status(200).json({
    status: "success",
    data: {
      user: req.user,
    },
  });
};

// Admin Dashboard
const getAdminDashboard = (req, res) => {
  res.status(200).json({
    status: "success",
    message: "Welcome Admin",
    data: {
      user: req.user,
    },
  });
};

// Logout باستخدام Sessions
const logoutSession = (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);

    res.clearCookie("connect.sid");

    res.status(200).json({
      status: "success",
      message: "Logged Out Successfully",
    });
  });
};

module.exports = {
  register,
  login,
  refresh,
  logout,
  loginWithSession,
  logoutSession,
  getMe,
  getAdminDashboard,
};
