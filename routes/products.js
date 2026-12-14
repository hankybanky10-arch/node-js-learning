const express = require("express");
const router = express.Router();

// استيراد Controller functions
const {
  getAllProducts,
  getProductById,
  addProduct,
  updateProduct,
  deleteProduct,
  searchProducts,
} = require("../controllers/productsController");

// عرض جميع المنتجات
router.get("/", getAllProducts);

// البحث عن منتج بالاسم
router.get("/search", searchProducts);

// عرض منتج باستخدام ID
router.get("/:id", getProductById);

// إضافة منتج
router.post("/", addProduct);

// تعديل منتج
router.put("/:id", updateProduct);

// حذف منتج
router.delete("/:id", deleteProduct);

module.exports = router;
