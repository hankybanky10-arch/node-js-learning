const { buyProduct, getMyPurchases } = require("../services/purchasesService");

const purchaseProduct = async (req, res) => {
  const { productId, quantity } = req.body;

  const purchase = await buyProduct(
    req.user.id,
    Number(productId),
    Number(quantity),
  );

  res.status(201).json({
    status: "success",
    message: "Purchase Completed Successfully",
    data: { purchase },
  });
};

const getMyPurchasesController = async (req, res) => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 10);

  const result = await getMyPurchases(req.user.id, page, limit);

  res.status(200).json({
    status: "success",
    results: result.purchases.length,
    pagination: {
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
    },
    data: {
      purchases: result.purchases,
    },
  });
};

module.exports = {
  purchaseProduct,
  getMyPurchasesController,
};
