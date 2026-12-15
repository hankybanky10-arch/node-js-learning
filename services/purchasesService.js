
const pool = require("../db");
const AppError = require("../utils/AppError");
const { deleteCache } = require("../utils/cache");

const {
  findProductForUpdate,
  decreaseProductStock,
  createPurchase,
  getUserPurchases,
} = require("../repositories/purchasesRepository");

// Buy Product
const buyProduct = async (userId, productId, quantity) => {
  if (!Number.isInteger(userId) || userId <= 0) {
    throw new AppError("Invalid User ID", 400);
  }

  if (!Number.isInteger(productId) || productId <= 0) {
    throw new AppError("Invalid Product ID", 400);
  }

  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new AppError("Quantity Must Be a Positive Integer", 400);
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const product = await findProductForUpdate(client, productId);

    if (!product) {
      throw new AppError("Product Not Found", 404);
    }

    if (product.stock < quantity) {
      throw new AppError("Insufficient Stock", 400);
    }

    await decreaseProductStock(client, productId, quantity);

    const purchase = await createPurchase(
      client,
      userId,
      productId,
      quantity,
      product.price,
    );

    await client.query("COMMIT");

    // تحديث كاش المنتجات بعد نجاح الشراء
    await deleteCache("products:list");

    return purchase;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Rollback Failed:", rollbackError);
    }

    throw error;
  } finally {
    client.release();
  }
};

// Get Current User Purchases
const getMyPurchases = async (userId, page = 1, limit = 10) => {
  if (!Number.isInteger(userId) || userId <= 0) {
    throw new AppError("Invalid User ID", 400);
  }

  if (!Number.isInteger(page) || page < 1) {
    throw new AppError("Page Must Be a Positive Integer", 400);
  }

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new AppError("Limit Must Be Between 1 and 100", 400);
  }

  return getUserPurchases(userId, page, limit);
};

module.exports = {
  buyProduct,
  getMyPurchases,
};
