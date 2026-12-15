
const express = require("express");
const router = express.Router();

const {
  purchaseProduct,
  getMyPurchasesController,
} = require("../controllers/purchasesController");

const { protect } = require("../middlewares/authMiddleware");

router.post("/", protect, purchaseProduct);
router.get("/my-purchases", protect, getMyPurchasesController);

module.exports = router;
