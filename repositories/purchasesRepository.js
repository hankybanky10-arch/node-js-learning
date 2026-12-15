const pool = require("../db");

const findProductForUpdate = async (client, productId) => {
  const result = await client.query(
    `SELECT id, name, price, stock
     FROM products
     WHERE id = $1
     FOR UPDATE`,
    [productId],
  );

  return result.rows[0];
};

const decreaseProductStock = async (client, productId, quantity) => {
  const result = await client.query(
    `UPDATE products
     SET stock = stock - $1
     WHERE id = $2
     RETURNING id, name, price, stock`,
    [quantity, productId],
  );

  return result.rows[0];
};

const createPurchase = async (
  client,
  userId,
  productId,
  quantity,
  unitPrice,
) => {
  const result = await client.query(
    `INSERT INTO purchases (user_id, product_id, quantity, unit_price)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [userId, productId, quantity, unitPrice],
  );

  return result.rows[0];
};

// جلب مشتريات المستخدم مع Pagination
const getUserPurchases = async (userId, page, limit) => {
  const offset = (page - 1) * limit;

  // حساب إجمالي مشتريات المستخدم
  const countResult = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM purchases
     WHERE user_id = $1`,
    [userId],
  );

  const total = countResult.rows[0].total;

  // جلب الصفحة المطلوبة
  const purchasesResult = await pool.query(
    `SELECT
       purchases.*,
       products.name AS product_name
     FROM purchases
     LEFT JOIN products
       ON purchases.product_id = products.id
     WHERE purchases.user_id = $1
     ORDER BY purchases.id DESC
     LIMIT $2
     OFFSET $3`,
    [userId, limit, offset],
  );

  return {
    purchases: purchasesResult.rows,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
};

module.exports = {
  findProductForUpdate,
  decreaseProductStock,
  createPurchase,
  getUserPurchases,
};
