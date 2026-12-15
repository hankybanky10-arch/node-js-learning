
const pool = require("../db");

// البحث عن مستخدم بالإيميل
// نجيب بيانات المصادقة المطلوبة فقط، ومنها password_hash
const findUserByEmail = async (email) => {
  const result = await pool.query(
    `SELECT id, name, email, password_hash, role
     FROM users
     WHERE email = $1`,
    [email],
  );

  return result.rows[0];
};

// إنشاء مستخدم جديد
const createUser = async (name, email, passwordHash) => {
  const result = await pool.query(
    `INSERT INTO users (name, email, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id, name, email, role, created_at`,
    [name, email, passwordHash],
  );

  return result.rows[0];
};

// إنشاء Refresh Token لأول مرة
const createRefreshToken = async ({
  userId,
  tokenHash,
  familyId,
  expiresAt,
  userAgent,
  ipAddress,
}) => {
  await pool.query(
    `INSERT INTO refresh_tokens
     (user_id, token_hash, family_id, expires_at, user_agent, ip_address)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [userId, tokenHash, familyId, expiresAt, userAgent, ipAddress],
  );
};

// تدوير Refresh Token داخل Transaction
const rotateRefreshToken = async ({
  oldTokenHash,
  newTokenHash,
  expiresAt,
  userAgent,
  ipAddress,
}) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `SELECT
         rt.id,
         rt.user_id,
         rt.family_id,
         rt.expires_at,
         rt.revoked_at,
         u.name,
         u.email,
         u.role
       FROM refresh_tokens rt
       JOIN users u ON u.id = rt.user_id
       WHERE rt.token_hash = $1
       FOR UPDATE OF rt`,
      [oldTokenHash],
    );

    const token = result.rows[0];

    if (!token) {
      await client.query("ROLLBACK");
      return { status: "invalid" };
    }

    // اكتشاف إعادة استخدام Token قديم
    if (token.revoked_at) {
      await client.query(
        `UPDATE refresh_tokens
         SET revoked_at = COALESCE(revoked_at, CURRENT_TIMESTAMP)
         WHERE family_id = $1`,
        [token.family_id],
      );

      await client.query("COMMIT");

      return { status: "reuse_detected" };
    }

    // Token منتهي الصلاحية
    if (new Date(token.expires_at) <= new Date()) {
      await client.query(
        `UPDATE refresh_tokens
         SET revoked_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [token.id],
      );

      await client.query("COMMIT");

      return { status: "expired" };
    }

    // إبطال القديم
    await client.query(
      `UPDATE refresh_tokens
       SET revoked_at = CURRENT_TIMESTAMP,
           replaced_by_token_hash = $1
       WHERE id = $2`,
      [newTokenHash, token.id],
    );

    // إنشاء الجديد داخل نفس Transaction
    await client.query(
      `INSERT INTO refresh_tokens
       (user_id, token_hash, family_id, expires_at, user_agent, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        token.user_id,
        newTokenHash,
        token.family_id,
        expiresAt,
        userAgent,
        ipAddress,
      ],
    );

    await client.query("COMMIT");

    return {
      status: "rotated",
      user: {
        id: token.user_id,
        name: token.name,
        email: token.email,
        role: token.role,
      },
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

// إلغاء عائلة Refresh Tokens عند Logout
const revokeRefreshTokenFamily = async (tokenHash) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `SELECT family_id
       FROM refresh_tokens
       WHERE token_hash = $1
       FOR UPDATE`,
      [tokenHash],
    );

    const token = result.rows[0];

    if (!token) {
      await client.query("COMMIT");
      return false;
    }

    await client.query(
      `UPDATE refresh_tokens
       SET revoked_at = COALESCE(revoked_at, CURRENT_TIMESTAMP)
       WHERE family_id = $1`,
      [token.family_id],
    );

    await client.query("COMMIT");

    return true;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

module.exports = {
  findUserByEmail,
  createUser,
  createRefreshToken,
  rotateRefreshToken,
  revokeRefreshTokenFamily,
};
