const AppError = require("../utils/AppError");

const {
  getAllProducts: getAllProductsService,
  searchProducts: searchProductsService,
  getProductById: getProductByIdService,
  addProduct: addProductService,
  updateProduct: updateProductService,
  deleteProduct: deleteProductService,
} = require("../services/productsService");

// جلب المنتجات مع Pagination وFiltering وSorting
const getAllProducts = async (req, res) => {
  const products = await getAllProductsService(req.query || {});

  res.json(products);
};

// جلب منتج باستخدام ID
const getProductById = async (req, res) => {
  const id = Number(req.params.id);

  const product = await getProductByIdService(id);

  res.json(product);
};

// البحث عن منتج بالاسم
const searchProducts = async (req, res) => {
  const productName = req.query.name;

  if (typeof productName !== "string" || productName.trim() === "") {
    throw new AppError("Product Name is Required", 400);
  }

  const product = await searchProductsService(productName);

  res.json(product);
};

// إضافة منتج
const addProduct = async (req, res) => {
  const { name, price, stock } = req.body || {};

  const product = await addProductService(name, price, stock);

  res.status(201).json({
    message: "Product Added Successfully",
    product,
  });
};

// تعديل منتج
const updateProduct = async (req, res) => {
  const productId = Number(req.params.id);

  const product = await updateProductService(productId, req.body);

  res.status(200).json({
    message: "Product Updated Successfully",
    product,
  });
};

// حذف منتج
const deleteProduct = async (req, res) => {
  const productId = Number(req.params.id);

  const product = await deleteProductService(productId);

  res.status(200).json({
    message: "Product Deleted Successfully",
    product,
  });
};

module.exports = {
  getAllProducts,
  getProductById,
  searchProducts,
  addProduct,
  updateProduct,
  deleteProduct,
};
