const AppError = require("../utils/AppError");

const {
  getCache,
  getCacheVersion,
  setCacheIfVersionMatches,
  deleteCache,
} = require("../utils/cache");

const {
  getProducts: getProductsRepository,
  findProductByName,
  findProductById,
  createProduct,
  updateProduct: updateProductRepository,
  deleteProduct: deleteProductRepository,
} = require("../repositories/productsRepository");

const CACHE_NAMESPACE = "products:list";
const CACHE_TTL = 60;

// تحويل والتحقق من أرقام Pagination
const parseInteger = (value, defaultValue, fieldName, maxValue) => {
  if (value === undefined) {
    return defaultValue;
  }

  if (
    typeof value !== "string" ||
    value.trim() === "" ||
    !/^\d+$/.test(value)
  ) {
    throw new AppError(`${fieldName} Must Be a Valid Integer`, 400);
  }

  const number = Number(value);

  if (!Number.isSafeInteger(number) || number <= 0) {
    throw new AppError(`${fieldName} Must Be a Positive Integer`, 400);
  }

  if (maxValue !== undefined && number > maxValue) {
    throw new AppError(`${fieldName} Cannot Exceed ${maxValue}`, 400);
  }

  return number;
};

// التحقق من السعر
const parsePrice = (value, fieldName) => {
  if (value === undefined) {
    return undefined;
  }

  if (
    typeof value !== "string" ||
    value.trim() === "" ||
    !/^\d+(\.\d+)?$/.test(value)
  ) {
    throw new AppError(`${fieldName} Must Be a Valid Number`, 400);
  }

  const number = Number(value);

  if (!Number.isFinite(number) || number < 0) {
    throw new AppError(`${fieldName} Must Be a Valid Number`, 400);
  }

  return number;
};

// تجهيز خيارات البحث
const buildProductOptions = (query = {}) => {
  const page = parseInteger(query.page, 1, "Page");

  const limit = parseInteger(query.limit, 10, "Limit", 100);

  const minPrice = parsePrice(query.minPrice, "Minimum Price");

  const maxPrice = parsePrice(query.maxPrice, "Maximum Price");

  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    throw new AppError(
      "Minimum Price Cannot Be Greater Than Maximum Price",
      400,
    );
  }

  const allowedSortFields = ["id", "name", "price", "stock"];

  const sortBy = query.sortBy === undefined ? "id" : query.sortBy;

  if (typeof sortBy !== "string" || !allowedSortFields.includes(sortBy)) {
    throw new AppError("Invalid Sort Field", 400);
  }

  const order = query.order === undefined ? "asc" : query.order;

  if (
    typeof order !== "string" ||
    !["asc", "desc"].includes(order.toLowerCase())
  ) {
    throw new AppError("Invalid Sort Order", 400);
  }

  return {
    page,
    limit,
    minPrice,
    maxPrice,
    sortBy,
    order: order.toLowerCase(),
  };
};

// جلب المنتجات مع Pagination وFiltering وSorting
const getAllProducts = async (query = {}) => {
  const options = buildProductOptions(query);

  // قراءة إصدار الكاش
  const cacheVersion = await getCacheVersion(CACHE_NAMESPACE);

  let cacheKey = null;

  if (cacheVersion !== null) {
    const queryKey = encodeURIComponent(JSON.stringify(options));

    cacheKey = `${CACHE_NAMESPACE}:${cacheVersion}:${queryKey}`;

    const cachedData = await getCache(cacheKey);

    if (cachedData !== null) {
      console.log("Products List From Redis");

      return cachedData;
    }
  }

  // جلب البيانات من PostgreSQL
  console.log("Products List From PostgreSQL");

  const result = await getProductsRepository(options);

  const totalPages = Math.ceil(result.total / options.limit);

  const response = {
    status: "success",
    results: result.products.length,
    pagination: {
      page: options.page,
      limit: options.limit,
      totalProducts: result.total,
      totalPages,
      hasNextPage: options.page < totalPages,
      hasPreviousPage: options.page > 1 && totalPages > 0,
    },
    data: {
      products: result.products,
    },
  };

  // حفظ النتائج في Redis
  if (cacheVersion !== null && cacheKey !== null) {
    await setCacheIfVersionMatches(
      CACHE_NAMESPACE,
      response,
      cacheVersion,
      CACHE_TTL,
      cacheKey,
    );
  }

  return response;
};

// البحث عن منتج بالاسم
const searchProducts = async (productName) => {
  const product = await findProductByName(productName.trim());

  if (!product) {
    throw new AppError("Product Not Found", 404);
  }

  return product;
};

// جلب منتج باستخدام ID
const getProductById = async (id) => {
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError("Invalid Product ID", 400);
  }

  const product = await findProductById(id);

  if (!product) {
    throw new AppError("Product Not Found", 404);
  }

  return product;
};

// إبطال كاش قائمة المنتجات
const invalidateProductsCache = async () => {
  await deleteCache(CACHE_NAMESPACE);
};

// إضافة منتج
const addProduct = async (name, price, stock) => {
  if (typeof name !== "string" || name.trim() === "") {
    throw new AppError("Product Name is Required", 400);
  }

  const numericPrice = Number(price);

  if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
    throw new AppError("Product Price Must Be a Positive Number", 400);
  }

  const numericStock = Number(stock);

  if (!Number.isInteger(numericStock) || numericStock < 0) {
    throw new AppError("Product Stock Must Be a Valid Number", 400);
  }

  const existingProduct = await findProductByName(name.trim());

  if (existingProduct) {
    throw new AppError("Product Already Exists", 400);
  }

  const product = await createProduct(name.trim(), numericPrice, numericStock);

  await invalidateProductsCache();

  return product;
};

// تعديل منتج
const updateProduct = async (id, data) => {
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError("Invalid Product ID", 400);
  }

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new AppError("Invalid Product Data", 400);
  }

  const currentProduct = await findProductById(id);

  if (!currentProduct) {
    throw new AppError("Product Not Found", 404);
  }

  let updatedName = currentProduct.name;
  let updatedPrice = Number(currentProduct.price);

  if (data.name !== undefined) {
    if (typeof data.name !== "string" || data.name.trim() === "") {
      throw new AppError("Product Name is Required", 400);
    }

    updatedName = data.name.trim();

    const existingProduct = await findProductByName(updatedName);

    if (existingProduct && Number(existingProduct.id) !== id) {
      throw new AppError("Product Already Exists", 400);
    }
  }

  if (data.price !== undefined) {
    updatedPrice = Number(data.price);

    if (!Number.isFinite(updatedPrice) || updatedPrice <= 0) {
      throw new AppError("Product Price Must Be a Positive Number", 400);
    }
  }

  const product = await updateProductRepository(id, updatedName, updatedPrice);

  await invalidateProductsCache();

  return product;
};

// حذف منتج
const deleteProduct = async (id) => {
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError("Invalid Product ID", 400);
  }

  const product = await deleteProductRepository(id);

  if (!product) {
    throw new AppError("Product Not Found", 404);
  }

  await invalidateProductsCache();

  return product;
};

module.exports = {
  getAllProducts,
  searchProducts,
  getProductById,
  addProduct,
  updateProduct,
  deleteProduct,
};
