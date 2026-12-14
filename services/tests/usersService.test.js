jest.mock("bcrypt", () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));

jest.mock("../../repositories/usersRepository", () => ({
  findUserByEmail: jest.fn(),
  createUser: jest.fn(),
  createRefreshToken: jest.fn(),
  rotateRefreshToken: jest.fn(),
  revokeRefreshTokenFamily: jest.fn(),
}));

const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

const repository = require("../../repositories/usersRepository");

const {
  loginUser,
  refreshAccessToken,
  logoutRefreshToken,
} = require("../usersService");

describe("Refresh Token Authentication", () => {
  const user = {
    id: 1,
    name: "Test User",
    email: "test@example.com",
    role: "user",
    password_hash: "hashed-password",
  };

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.JWT_SECRET = "test-secret-for-jest";
  });

  test("Login should create Access and Refresh Tokens", async () => {
    repository.findUserByEmail.mockResolvedValue(user);
    bcrypt.compare.mockResolvedValue(true);
    repository.createRefreshToken.mockResolvedValue();

    const result = await loginUser("test@example.com", "password123");

    expect(result.token).toBeTruthy();
    expect(result.refreshToken).toHaveLength(128);

    const decoded = jwt.verify(result.token, process.env.JWT_SECRET);

    expect(decoded.id).toBe(user.id);
    expect(decoded.role).toBe(user.role);

    expect(repository.createRefreshToken).toHaveBeenCalledTimes(1);
  });

  test("Refresh should rotate the old token", async () => {
    repository.rotateRefreshToken.mockResolvedValue({
      status: "rotated",
      user: {
        id: 1,
        name: "Test User",
        email: "test@example.com",
        role: "user",
      },
    });

    const result = await refreshAccessToken("old-refresh-token");

    expect(result.token).toBeTruthy();
    expect(result.refreshToken).toHaveLength(128);

    expect(repository.rotateRefreshToken).toHaveBeenCalledTimes(1);

    const decoded = jwt.verify(result.token, process.env.JWT_SECRET);

    expect(decoded.id).toBe(1);
  });

  test("Refresh should reject reused tokens", async () => {
    repository.rotateRefreshToken.mockResolvedValue({
      status: "reuse_detected",
    });

    await expect(refreshAccessToken("old-refresh-token")).rejects.toMatchObject(
      {
        statusCode: 401,
        message: "Refresh Token Reuse Detected. Please Login Again",
      },
    );
  });

  test("Logout should revoke the token family", async () => {
    repository.revokeRefreshTokenFamily.mockResolvedValue(true);

    await logoutRefreshToken("refresh-token");

    expect(repository.revokeRefreshTokenFamily).toHaveBeenCalledTimes(1);
  });
});
