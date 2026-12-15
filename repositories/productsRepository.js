
const pool = require("../db");

// الأعمدة المسموح باستخدامها في الترتيب
const SORT_COLUMNS = {
  id: "id",
  name: "name",
  price: "price",
  stock: "stock",
};

// الأعمدة التي يحتاجها الـ API لعرض المنتجات
const PRODUCT_COLUMNS = "id, name, price, stock";

// جلب المنتجات مع Filtering + Sorting + Pagination
const getProducts = async ({
  page,
  limit,
  minPrice,
  maxPrice,
  sortBy,
  order,
}) => {
  const conditions = [];
  const values = [];

  if (minPrice !== undefined) {
    values.push(minPrice);
    conditions.push(`price >= $${values.length}`);
  }

  if (maxPrice !== undefined) {
    values.push(maxPrice);
    conditions.push(`price <= $${values.length}`);
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const sortColumn = SORT_COLUMNS[sortBy];
  const sortOrder = order === "desc" ? "DESC" : "ASC";

  const countResult = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM products
     ${whereClause}`,
    values,
  );

  const total = countResult.rows[0].total;
  const offset = (page - 1) * limit;
  const queryValues = [...values, limit, offset];

  const productsResult = await pool.query(
    `SELECT ${PRODUCT_COLUMNS}
     FROM products
     ${whereClause}
     ORDER BY ${sortColumn} ${sortOrder}
     LIMIT $${queryValues.length - 1}
     OFFSET $${queryValues.length}`,
    queryValues,
  );

  return {
    products: productsResult.rows,
    total,
  };
};

// جلب جميع المنتجات للاستخدام الداخلي
const getAllProducts = async () => {
  const result = await pool.query(
    `SELECT ${PRODUCT_COLUMNS}
     FROM products
     ORDER BY id ASC`,
  );

  return result.rows;
};

// البحث عن منتج بالاسم
const findProductByName = async (productName) => {
  const result = await pool.query(
    `SELECT ${PRODUCT_COLUMNS}
     FROM products
     WHERE LOWER(name) = LOWER($1)`,
    [productName],
  );

  return result.rows[0] || null;
};

// جلب منتج باستخدام ID
const findProductById = async (id) => {
  const result = await pool.query(
    `SELECT ${PRODUCT_COLUMNS}
     FROM products
     WHERE id = $1`,
    [id],
  );

  return result.rows[0] || null;
};

// إضافة منتج
const createProduct = async (name, price, stock) => {
  const result = await pool.query(
    `INSERT INTO products (name, price, stock)
     VALUES ($1, $2, $3)
     RETURNING ${PRODUCT_COLUMNS}`,
    [name, price, stock],
  );

  return result.rows[0];
};

// تعديل منتج
const updateProduct = async (id, name, price) => {
  const result = await pool.query(
    `UPDATE products
     SET name = $1, price = $2
     WHERE id = $3
     RETURNING ${PRODUCT_COLUMNS}`,
    [name, price, id],
  );

  return result.rows[0] || null;
};

// حذف منتج
const deleteProduct = async (id) => {
  const result = await pool.query(
    `DELETE FROM products
     WHERE id = $1
     RETURNING ${PRODUCT_COLUMNS}`,
    [id],
  );

  return result.rows[0] || null;
};

module.exports = {
  getProducts,
  getAllProducts,
  findProductByName,
  findProductById,
  createProduct,
  updateProduct,
  deleteProduct,
};
