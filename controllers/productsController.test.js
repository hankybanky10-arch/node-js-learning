// 1. عمل Mock للـ Service
jest.mock("../services/productsService", () => ({
  getAllProducts: jest.fn(),
  searchProducts: jest.fn(),
  getProductById: jest.fn(),
  addProduct: jest.fn(),
  updateProduct: jest.fn(),
  deleteProduct: jest.fn(),
}));

// 2. استيراد Service وController
const productsService = require("../services/productsService");

const { getAllProducts } = require("../controllers/productsController");

// 3. اختبار جلب المنتجات
test("getAllProducts should return products", async () => {
  // بيانات تجريبية
  const mockProducts = [
    {
      id: 1,
      name: "Laptop",
      price: "30000.00",
      stock: 10,
    },
  ];

  // تحديد النتيجة الوهمية للـ Service
  productsService.getAllProducts.mockResolvedValue(mockProducts);

  // تجهيز Request وResponse وهميين
  const req = {};

  const res = {
    json: jest.fn(),
  };

  // تنفيذ Controller
  await getAllProducts(req, res);

  // التأكد من النتيجة
  expect(productsService.getAllProducts).toHaveBeenCalled();

  expect(res.json).toHaveBeenCalledWith(mockProducts);
});

test("getAllProducts should throw error if service fails", async () => {
  const error = new Error("Database Error");

  productsService.getAllProducts.mockRejectedValue(error);

  const req = {};
  const res = {
    json: jest.fn(),
  };

  await expect(getAllProducts(req, res)).rejects.toThrow("Database Error");
});