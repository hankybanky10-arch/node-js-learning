// Mock Cache
jest.mock("../../utils/cache", () => ({
  getCache: jest.fn(),
  getCacheVersion: jest.fn(),
  setCacheIfVersionMatches: jest.fn(),
  deleteCache: jest.fn(),
}));

// Mock Repository
jest.mock("../../repositories/productsRepository", () => ({
  getProducts: jest.fn(),
  getAllProducts: jest.fn(),
  findProductByName: jest.fn(),
  findProductById: jest.fn(),
  createProduct: jest.fn(),
  updateProduct: jest.fn(),
  deleteProduct: jest.fn(),
}));

const cache = require("../../utils/cache");
const repository = require("../../repositories/productsRepository");

const {
  getAllProducts,
  searchProducts,
  getProductById,
  addProduct,
  updateProduct,
  deleteProduct,
} = require("../productsService");

describe("Products Service", () => {
  beforeEach(() => {
    jest.clearAllMocks();

    cache.getCacheVersion.mockResolvedValue("1");
    cache.getCache.mockResolvedValue(null);

    repository.getProducts.mockResolvedValue({
      products: [],
      total: 0,
    });
  });

  // 1. Cache MISS
  test("should return paginated products from PostgreSQL when cache is empty", async () => {
    const mockProducts = [
      { id: 1, name: "Laptop", price: "30000.00", stock: 10 },
    ];

    repository.getProducts.mockResolvedValue({
      products: mockProducts,
      total: 1,
    });

    const result = await getAllProducts();

    expect(repository.getProducts).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      minPrice: undefined,
      maxPrice: undefined,
      sortBy: "id",
      order: "asc",
    });

    expect(result.data.products).toEqual(mockProducts);
    expect(result.pagination).toEqual({
      page: 1,
      limit: 10,
      totalProducts: 1,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    });

    expect(cache.setCacheIfVersionMatches).toHaveBeenCalledWith(
      "products:list",
      result,
      "1",
      60,
      expect.any(String),
    );
  });

  // 2. Cache HIT
  test("should return products from Redis without calling PostgreSQL", async () => {
    const cachedResponse = {
      status: "success",
      results: 1,
      pagination: {
        page: 1,
        limit: 10,
        totalProducts: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
      data: {
        products: [{ id: 1, name: "Laptop", price: "30000.00", stock: 10 }],
      },
    };

    cache.getCache.mockResolvedValue(cachedResponse);

    const result = await getAllProducts();

    expect(result).toEqual(cachedResponse);
    expect(repository.getProducts).not.toHaveBeenCalled();
    expect(cache.setCacheIfVersionMatches).not.toHaveBeenCalled();
  });

  // 3. Pagination options
  test("should accept valid pagination options", async () => {
    await getAllProducts({ page: "2", limit: "5" });

    expect(repository.getProducts).toHaveBeenCalledWith({
      page: 2,
      limit: 5,
      minPrice: undefined,
      maxPrice: undefined,
      sortBy: "id",
      order: "asc",
    });
  });

  // 4. Invalid page
  test("should reject an invalid page number", async () => {
    await expect(getAllProducts({ page: "0" })).rejects.toThrow();
    expect(repository.getProducts).not.toHaveBeenCalled();
  });

  // 5. Invalid limit
  test("should reject a limit greater than 100", async () => {
    await expect(getAllProducts({ limit: "101" })).rejects.toThrow();
    expect(repository.getProducts).not.toHaveBeenCalled();
  });

  // 6. Price filtering
  test("should accept valid price filters", async () => {
    await getAllProducts({
      minPrice: "500",
      maxPrice: "30000",
    });

    expect(repository.getProducts).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      minPrice: 500,
      maxPrice: 30000,
      sortBy: "id",
      order: "asc",
    });
  });

  // 7. Invalid price range
  test("should reject minimum price greater than maximum price", async () => {
    await expect(
      getAllProducts({
        minPrice: "30000",
        maxPrice: "500",
      }),
    ).rejects.toThrow();

    expect(repository.getProducts).not.toHaveBeenCalled();
  });

  // 8. Sorting
  test("should accept valid sorting options", async () => {
    await getAllProducts({
      sortBy: "price",
      order: "desc",
    });

    expect(repository.getProducts).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      minPrice: undefined,
      maxPrice: undefined,
      sortBy: "price",
      order: "desc",
    });
  });

  // 9. Invalid sort field
  test("should reject an invalid sort field", async () => {
    await expect(getAllProducts({ sortBy: "password" })).rejects.toThrow();

    expect(repository.getProducts).not.toHaveBeenCalled();
  });

  // 10. Empty product name
  test("should reject adding a product with empty name", async () => {
    await expect(addProduct("", 100, 5)).rejects.toThrow(
      "Product Name is Required",
    );

    expect(repository.findProductByName).not.toHaveBeenCalled();
    expect(repository.createProduct).not.toHaveBeenCalled();
  });

  // 11. Invalid price
  test("should reject adding a product with invalid price", async () => {
    await expect(addProduct("Laptop", -100, 5)).rejects.toThrow(
      "Product Price Must Be a Positive Number",
    );

    expect(repository.findProductByName).not.toHaveBeenCalled();
    expect(repository.createProduct).not.toHaveBeenCalled();
  });

  // 12. Invalid stock
  test("should reject adding a product with invalid stock", async () => {
    await expect(addProduct("Laptop", 100, -5)).rejects.toThrow(
      "Product Stock Must Be a Valid Number",
    );

    expect(repository.findProductByName).not.toHaveBeenCalled();
    expect(repository.createProduct).not.toHaveBeenCalled();
  });

  // 13. Existing product
  test("should reject adding an existing product", async () => {
    repository.findProductByName.mockResolvedValue({
      id: 1,
      name: "Laptop",
      price: "30000.00",
      stock: 10,
    });

    await expect(addProduct("Laptop", 100, 5)).rejects.toThrow(
      "Product Already Exists",
    );

    expect(repository.createProduct).not.toHaveBeenCalled();
  });

  // 14. Successful addition
  test("should add a new product and invalidate cache", async () => {
    const mockProduct = {
      id: 10,
      name: "Tablet",
      price: 5000,
      stock: 8,
    };

    repository.findProductByName.mockResolvedValue(null);
    repository.createProduct.mockResolvedValue(mockProduct);

    const result = await addProduct(" Tablet ", 5000, 8);

    expect(repository.findProductByName).toHaveBeenCalledWith("Tablet");
    expect(repository.createProduct).toHaveBeenCalledWith("Tablet", 5000, 8);
    expect(cache.deleteCache).toHaveBeenCalledWith("products:list");
    expect(result).toEqual(mockProduct);
  });

  // 15. Update nonexistent product
  test("should reject updating a product that does not exist", async () => {
    repository.findProductById.mockResolvedValue(null);

    await expect(updateProduct(999, { name: "New Laptop" })).rejects.toThrow(
      "Product Not Found",
    );

    expect(repository.updateProduct).not.toHaveBeenCalled();
  });

  // 16. Successful update
  test("should update an existing product and invalidate cache", async () => {
    const currentProduct = {
      id: 1,
      name: "Laptop",
      price: "30000.00",
      stock: 10,
    };

    const updatedProduct = {
      id: 1,
      name: "Gaming Laptop",
      price: "35000.00",
      stock: 10,
    };

    repository.findProductById.mockResolvedValue(currentProduct);
    repository.findProductByName.mockResolvedValue(null);
    repository.updateProduct.mockResolvedValue(updatedProduct);

    const result = await updateProduct(1, {
      name: "Gaming Laptop",
      price: 35000,
    });

    expect(repository.updateProduct).toHaveBeenCalledWith(
      1,
      "Gaming Laptop",
      35000,
    );

    expect(cache.deleteCache).toHaveBeenCalledWith("products:list");
    expect(result).toEqual(updatedProduct);
  });

  // 17. Duplicate name during update
  test("should reject updating to an existing product name", async () => {
    repository.findProductById.mockResolvedValue({
      id: 1,
      name: "Laptop",
      price: "30000.00",
      stock: 10,
    });

    repository.findProductByName.mockResolvedValue({
      id: 2,
      name: "Gaming Laptop",
    });

    await expect(updateProduct(1, { name: "Gaming Laptop" })).rejects.toThrow(
      "Product Already Exists",
    );

    expect(repository.updateProduct).not.toHaveBeenCalled();
  });

  // 18. Invalid price during update
  test("should reject updating with an invalid price", async () => {
    repository.findProductById.mockResolvedValue({
      id: 1,
      name: "Laptop",
      price: "30000.00",
      stock: 10,
    });

    await expect(updateProduct(1, { price: -500 })).rejects.toThrow(
      "Product Price Must Be a Positive Number",
    );

    expect(repository.updateProduct).not.toHaveBeenCalled();
  });

  // 19. Product not found by ID
  test("should reject getting a product that does not exist", async () => {
    repository.findProductById.mockResolvedValue(null);

    await expect(getProductById(999)).rejects.toThrow("Product Not Found");
  });

  // 20. Successful get by ID
  test("should return a product by ID", async () => {
    const mockProduct = {
      id: 1,
      name: "Laptop",
      price: "30000.00",
      stock: 10,
    };

    repository.findProductById.mockResolvedValue(mockProduct);

    const result = await getProductById(1);

    expect(repository.findProductById).toHaveBeenCalledWith(1);
    expect(result).toEqual(mockProduct);
  });

  // 21. Search product
  test("should search for a product using a trimmed name", async () => {
    const mockProduct = {
      id: 1,
      name: "Laptop",
      price: "30000.00",
      stock: 10,
    };

    repository.findProductByName.mockResolvedValue(mockProduct);

    const result = await searchProducts(" Laptop ");

    expect(repository.findProductByName).toHaveBeenCalledWith("Laptop");
    expect(result).toEqual(mockProduct);
  });

  // 22. Search nonexistent product
  test("should reject searching for a nonexistent product", async () => {
    repository.findProductByName.mockResolvedValue(null);

    await expect(searchProducts("Unknown")).rejects.toThrow(
      "Product Not Found",
    );
  });

  // 23. Delete nonexistent product
  test("should reject deleting a product that does not exist", async () => {
    repository.deleteProduct.mockResolvedValue(null);

    await expect(deleteProduct(999)).rejects.toThrow("Product Not Found");

    expect(cache.deleteCache).not.toHaveBeenCalled();
  });

  // 24. Successful deletion
  test("should delete a product and invalidate cache", async () => {
    const deletedProduct = {
      id: 1,
      name: "Laptop",
      price: "30000.00",
      stock: 10,
    };

    repository.deleteProduct.mockResolvedValue(deletedProduct);

    const result = await deleteProduct(1);

    expect(repository.deleteProduct).toHaveBeenCalledWith(1);
    expect(cache.deleteCache).toHaveBeenCalledWith("products:list");
    expect(result).toEqual(deletedProduct);
  });
});
