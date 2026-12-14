const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const AppError = require("../utils/AppError");

const {
  findUserByEmail,
  createUser,
  createRefreshToken,
  rotateRefreshToken,
  revokeRefreshTokenFamily,
} = require("../repositories/usersRepository");

const ACCESS_TOKEN_TTL = "15m";
const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// إنشاء Access Token
const createAccessToken = (user) => {
  return jwt.sign(
    {
      id: user.id,
      role: user.role,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: ACCESS_TOKEN_TTL,
    },
  );
};

// إنشاء Refresh Token عشوائي
const createRefreshTokenValue = () => {
  return crypto.randomBytes(64).toString("hex");
};

// تخزين Hash فقط
const hashRefreshToken = (token) => {
  return crypto.createHash("sha256").update(token).digest("hex");
};

// Register
const registerUser = async (name, email, password) => {
  if (!name || !email || !password) {
    throw new AppError("All Fields Are Required", 400);
  }

  const existingUser = await findUserByEmail(email);

  if (existingUser) {
    throw new AppError("Email Already Exists", 409);
  }

  const passwordHash = await bcrypt.hash(password, 12);

  return createUser(name, email, passwordHash);
};

// التحقق من بيانات تسجيل الدخول
const authenticateUser = async (email, password) => {
  if (!email || !password) {
    throw new AppError("Email and Password Are Required", 400);
  }

  const user = await findUserByEmail(email);

  if (!user) {
    throw new AppError("Invalid Email or Password", 401);
  }

  const isPasswordCorrect = await bcrypt.compare(password, user.password_hash);

  if (!isPasswordCorrect) {
    throw new AppError("Invalid Email or Password", 401);
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
};

// Login باستخدام JWT + Refresh Token
const loginUser = async (email, password, metadata = {}) => {
  const user = await authenticateUser(email, password);

  const accessToken = createAccessToken(user);

  const refreshToken = createRefreshTokenValue();

  const tokenHash = hashRefreshToken(refreshToken);

  const familyId = crypto.randomUUID();

  await createRefreshToken({
    userId: user.id,
    tokenHash,
    familyId,
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
    userAgent: metadata.userAgent || null,
    ipAddress: metadata.ipAddress || null,
  });

  return {
    user,
    token: accessToken,
    refreshToken,
  };
};

// Refresh + Rotation
const refreshAccessToken = async (refreshToken, metadata = {}) => {
  if (!refreshToken) {
    throw new AppError("Refresh Token Is Required", 401);
  }

  const oldTokenHash = hashRefreshToken(refreshToken);

  const newRefreshToken = createRefreshTokenValue();

  const newTokenHash = hashRefreshToken(newRefreshToken);

  const result = await rotateRefreshToken({
    oldTokenHash,
    newTokenHash,
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
    userAgent: metadata.userAgent || null,
    ipAddress: metadata.ipAddress || null,
  });

  if (result.status === "reuse_detected") {
    throw new AppError("Refresh Token Reuse Detected. Please Login Again", 401);
  }

  if (result.status !== "rotated") {
    throw new AppError("Invalid or Expired Refresh Token", 401);
  }

  return {
    token: createAccessToken(result.user),
    refreshToken: newRefreshToken,
    user: result.user,
  };
};

// Logout
const logoutRefreshToken = async (refreshToken) => {
  if (!refreshToken) {
    return;
  }

  const tokenHash = hashRefreshToken(refreshToken);

  await revokeRefreshTokenFamily(tokenHash);
};

module.exports = {
  registerUser,
  loginUser,
  authenticateUser,
  refreshAccessToken,
  logoutRefreshToken,
};
