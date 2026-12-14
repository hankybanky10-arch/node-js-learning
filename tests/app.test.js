const request = require("supertest");

// Mock PostgreSQL
jest.mock("../db", () => ({
  query: jest.fn(),
}));

// Mock Redis
jest.mock("../redis", () => ({
  redisClient: {
    eval: jest.fn(),
    set: jest.fn(),
    get: jest.fn(),
    del: jest.fn(),
  },
  connectRedis: jest.fn(),
}));

// Mock Sessions
jest.mock("express-session", () =>
  jest.fn(() => (req, res, next) => {
    req.session = {};
    req.sessionID = "test-session";
    next();
  }),
);

// Mock PostgreSQL Session Store
jest.mock(
  "connect-pg-simple",
  () => () =>
    class MockPgSession {
      constructor(options) {
        this.options = options;
      }
    },
);

// Mock Rate Limiter
jest.mock("../middleware/rateLimiter", () =>
  jest.fn(() => (req, res, next) => next()),
);

// Mock Distributed Lock
jest.mock("../utils/distributedLock", () => ({
  withLock: jest.fn(async (name, callback) => callback()),
}));

// Mock Email Queue
jest.mock("../queues/emailQueue", () => ({
  add: jest.fn(),
}));

// Mock Cache
jest.mock("../utils/cache", () => ({
  getCache: jest.fn(),
  getCacheVersion: jest.fn(),
  setCacheIfVersionMatches: jest.fn(),
  deleteCache: jest.fn(),
}));

// Mock Products Repository
jest.mock("../repositories/productsRepository", () => ({
  getProducts: jest.fn(),
  getAllProducts: jest.fn(),
  findProductByName: jest.fn(),
  findProductById: jest.fn(),
  createProduct: jest.fn(),
  updateProduct: jest.fn(),
  deleteProduct: jest.fn(),
}));

const app = require("../app");

const repository = require("../repositories/productsRepository");
const cache = require("../utils/cache");
const emailQueue = require("../queues/emailQueue");
const pool = require("../db");

// API Integration Tests
describe("API Integration Tests", () => {
  const product = {
    id: 1,
    name: "Laptop",
    price: "30000.00",
    stock: 10,
  };

  beforeEach(() => {
    jest.clearAllMocks();

    // إعداد Cache افتراضيًا
    cache.getCache.mockResolvedValue(null);
    cache.getCacheVersion.mockResolvedValue(null);

    // إعداد Repository افتراضيًا
    repository.getProducts.mockResolvedValue({
      products: [],
      total: 0,
    });

    repository.getAllProducts.mockResolvedValue([]);

    repository.findProductByName.mockResolvedValue(null);
    repository.findProductById.mockResolvedValue(null);
    repository.createProduct.mockResolvedValue(product);
    repository.updateProduct.mockResolvedValue(product);
    repository.deleteProduct.mockResolvedValue(product);
  });

  // 1. Home Route
  test("GET / should return welcome message", async () => {
    const response = await request(app).get("/");

    expect(response.status).toBe(200);
    expect(response.text).toBe("Welcome to My Store API");
  });

  // 2. Get Products With Pagination
  test("GET /products should return paginated products", async () => {
    repository.getProducts.mockResolvedValue({
      products: [product],
      total: 1,
    });

    const response = await request(app).get("/products");

    expect(response.status).toBe(200);

    expect(response.body).toEqual({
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
        products: [product],
      },
    });

    expect(repository.getProducts).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      minPrice: undefined,
      maxPrice: undefined,
      sortBy: "id",
      order: "asc",
    });
  });

  // 3. Get Products With Filters And Sorting
  test("GET /products should support filtering and sorting", async () => {
    repository.getProducts.mockResolvedValue({
      products: [product],
      total: 1,
    });

    const response = await request(app).get("/products").query({
      page: "2",
      limit: "5",
      minPrice: "1000",
      maxPrice: "50000",
      sortBy: "price",
      order: "desc",
    });

    expect(response.status).toBe(200);

    expect(repository.getProducts).toHaveBeenCalledWith({
      page: 2,
      limit: 5,
      minPrice: 1000,
      maxPrice: 50000,
      sortBy: "price",
      order: "desc",
    });
  });

  // 4. Reject Invalid Pagination
  test("GET /products should reject invalid pagination values", async () => {
    const response = await request(app).get("/products").query({ page: "0" });

    expect(response.status).toBe(400);
    expect(repository.getProducts).not.toHaveBeenCalled();
  });

  // 5. Reject Invalid Sorting
  test("GET /products should reject invalid sort field", async () => {
    const response = await request(app)
      .get("/products")
      .query({ sortBy: "password" });

    expect(response.status).toBe(400);
    expect(repository.getProducts).not.toHaveBeenCalled();
  });

  // 6. Get Product By ID
  test("GET /products/:id should return a product", async () => {
    repository.findProductById.mockResolvedValue(product);

    const response = await request(app).get("/products/1");

    expect(response.status).toBe(200);
    expect(response.body).toEqual(product);

    expect(repository.findProductById).toHaveBeenCalledWith(1);
  });

  // 7. Search Product
  test("GET /products/search should return matching product", async () => {
    repository.findProductByName.mockResolvedValue(product);

    const response = await request(app)
      .get("/products/search")
      .query({ name: "Laptop" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual(product);

    expect(repository.findProductByName).toHaveBeenCalledWith("Laptop");
  });

  // 8. Add Product
  test("POST /products should create a product", async () => {
    const newProduct = {
      id: 2,
      name: "Mouse",
      price: 500,
      stock: 20,
    };

    repository.createProduct.mockResolvedValue(newProduct);

    const response = await request(app).post("/products").send({
      name: "Mouse",
      price: 500,
      stock: 20,
    });

    expect(response.status).toBe(201);
    expect(response.body.product).toEqual(newProduct);

    expect(repository.createProduct).toHaveBeenCalledWith("Mouse", 500, 20);
  });

  // 9. Reject Invalid Product
  test("POST /products should reject invalid product data", async () => {
    const response = await request(app).post("/products").send({
      name: "",
      price: 500,
      stock: 20,
    });

    expect(response.status).toBe(400);

    expect(repository.createProduct).not.toHaveBeenCalled();
  });

  // 10. Update Product
  test("PUT /products/:id should update a product", async () => {
    const updatedProduct = {
      id: 1,
      name: "Gaming Laptop",
      price: "35000.00",
      stock: 10,
    };

    repository.findProductById.mockResolvedValue(product);
    repository.findProductByName.mockResolvedValue(null);
    repository.updateProduct.mockResolvedValue(updatedProduct);

    const response = await request(app).put("/products/1").send({
      name: "Gaming Laptop",
      price: 35000,
    });

    expect(response.status).toBe(200);
    expect(response.body.product).toEqual(updatedProduct);

    expect(repository.updateProduct).toHaveBeenCalledWith(
      1,
      "Gaming Laptop",
      35000,
    );
  });

  // 11. Delete Product
  test("DELETE /products/:id should delete a product", async () => {
    repository.deleteProduct.mockResolvedValue(product);

    const response = await request(app).delete("/products/1");

    expect(response.status).toBe(200);
    expect(response.body.product).toEqual(product);

    expect(repository.deleteProduct).toHaveBeenCalledWith(1);
  });

  // 12. Product Not Found
  test("GET /products/:id should return 404 when product does not exist", async () => {
    repository.findProductById.mockResolvedValue(null);

    const response = await request(app).get("/products/999");

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Product Not Found");
  });

  // 13. Unknown Route
  test("Unknown route should return 404", async () => {
    const response = await request(app).get("/unknown-route");

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("404 - Page Not Found");
  });

  // 14. Database Test Route
  test("GET /db-test should return database result", async () => {
    const mockResult = {
      rows: [{ now: "2026-12-12T12:00:00.000Z" }],
    };

    pool.query.mockResolvedValue(mockResult);

    const response = await request(app).get("/db-test");

    expect(response.status).toBe(200);
    expect(response.body).toEqual(mockResult.rows);

    expect(pool.query).toHaveBeenCalledWith("SELECT NOW()");
  });

  // 15. Email Queue
  test("POST /send-email-test should add email job", async () => {
    emailQueue.add.mockResolvedValue({ id: "job-123" });

    const response = await request(app)
      .post("/send-email-test")
      .send({ email: "test@example.com" });

    expect(response.status).toBe(202);

    expect(response.body.jobId).toBe("job-123");

    expect(emailQueue.add).toHaveBeenCalledWith("sendWelcomeEmail", {
      email: "test@example.com",
    });
  });

  // 16. Reject Missing Email
  test("POST /send-email-test should reject missing email", async () => {
    const response = await request(app).post("/send-email-test").send({});

    expect(response.status).toBe(400);

    expect(emailQueue.add).not.toHaveBeenCalled();
  });

  // 17. Session Test
  test("GET /session-test should create a session without exposing session ID", async () => {
    const response = await request(app).get("/session-test");

    expect(response.status).toBe(200);
    expect(response.body.status).toBe("success");
    expect(response.body.sessionID).toBeUndefined();
  });
});
