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
     RETURNING *`,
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

const getUserPurchases = async (userId) => {
  const result = await pool.query(
    `SELECT *
     FROM purchases
     WHERE user_id = $1
     ORDER BY id DESC`,
    [userId],
  );

  return result.rows;
};

module.exports = {
  findProductForUpdate,
  decreaseProductStock,
  createPurchase,
  getUserPurchases,
};
