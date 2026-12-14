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
  const purchases = await getMyPurchases(req.user.id);

  res.status(200).json({
    status: "success",
    results: purchases.length,
    data: { purchases },
  });
};

module.exports = {
  purchaseProduct,
  getMyPurchasesController,
};
