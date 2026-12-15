
const swaggerDocument = {
  openapi: "3.0.3",

  info: {
    title: "Node JS Learning API",
    version: "1.0.0",
    description:
      "API documentation for the Node.js Store application.",
  },

  servers: [
    {
      url: "http://127.0.0.1:3000",
      description: "Local development server",
    },
  ],

  tags: [
    { name: "Products", description: "Product management" },
    { name: "Users", description: "User authentication and accounts" },
    { name: "Purchases", description: "Product purchases" },
    { name: "Health", description: "Application health checks" },
  ],

  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
        description: "Enter your access token.",
      },

      refreshCookie: {
        type: "apiKey",
        in: "cookie",
        name: "refreshToken",
        description: "Refresh token cookie set by login.",
      },

      sessionCookie: {
        type: "apiKey",
        in: "cookie",
        name: "connect.sid",
        description: "Session cookie set by session login.",
      },
    },

    schemas: {
      ProductInput: {
        type: "object",
        required: ["name", "price", "stock"],
        properties: {
          name: { type: "string", example: "Gaming Laptop" },
          price: { type: "number", example: 30000 },
          stock: { type: "integer", example: 10 },
        },
      },

      ProductUpdate: {
        type: "object",
        properties: {
          name: { type: "string", example: "Gaming Laptop" },
          price: { type: "number", example: 35000 },
          stock: { type: "integer", example: 12 },
        },
      },

      RegisterInput: {
        type: "object",
        required: ["name", "email", "password"],
        properties: {
          name: { type: "string", example: "George" },
          email: { type: "string", format: "email", example: "user@example.com" },
          password: { type: "string", minLength: 8, example: "Password123" },
        },
      },

      LoginInput: {
        type: "object",
        required: ["email", "password"],
        properties: {
          email: { type: "string", format: "email", example: "user@example.com" },
          password: { type: "string", example: "Password123" },
        },
      },

      PurchaseInput: {
        type: "object",
        required: ["productId", "quantity"],
        properties: {
          productId: { type: "integer", example: 3 },
          quantity: { type: "integer", example: 2 },
        },
      },

      ErrorResponse: {
        type: "object",
        properties: {
          status: { type: "string", example: "fail" },
          message: { type: "string", example: "Invalid Request" },
        },
      },
    },
  },

  paths: {
    "/": {
      get: {
        summary: "Welcome message",
        responses: {
          200: {
            description: "API welcome message",
          },
        },
      },
    },

    "/health/live": {
      get: {
        tags: ["Health"],
        summary: "Check whether the application is alive",
        responses: {
          200: { description: "Application is alive" },
        },
      },
    },

    "/health/ready": {
      get: {
        tags: ["Health"],
        summary: "Check database and Redis availability",
        responses: {
          200: { description: "Dependencies are ready" },
          503: { description: "A dependency is unavailable" },
        },
      },
    },

    "/products": {
      get: {
        tags: ["Products"],
        summary: "Get products with pagination, filtering and sorting",
        parameters: [
          {
            name: "page",
            in: "query",
            schema: { type: "integer", default: 1 },
          },
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", default: 10 },
          },
          {
            name: "minPrice",
            in: "query",
            schema: { type: "number" },
          },
          {
            name: "maxPrice",
            in: "query",
            schema: { type: "number" },
          },
          {
            name: "sortBy",
            in: "query",
            schema: {
              type: "string",
              enum: ["id", "name", "price", "stock"],
              default: "id",
            },
          },
          {
            name: "order",
            in: "query",
            schema: {
              type: "string",
              enum: ["asc", "desc"],
              default: "asc",
            },
          },
        ],
        responses: {
          200: { description: "Products retrieved successfully" },
          400: { description: "Invalid query parameters" },
        },
      },

      post: {
        tags: ["Products"],
        summary: "Create a product",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ProductInput" },
            },
          },
        },
        responses: {
          201: { description: "Product created" },
          400: { description: "Invalid product data" },
        },
      },
    },

    "/products/search": {
      get: {
        tags: ["Products"],
        summary: "Search product by name",
        parameters: [
          {
            name: "name",
            in: "query",
            required: true,
            schema: { type: "string", example: "Laptop" },
          },
        ],
        responses: {
          200: { description: "Matching product" },
          400: { description: "Product name is required" },
          404: { description: "Product not found" },
        },
      },
    },

    "/products/{id}": {
      parameters: [
        {
          name: "id",
          in: "path",
          required: true,
          schema: { type: "integer" },
        },
      ],

      get: {
        tags: ["Products"],
        summary: "Get product by ID",
        responses: {
          200: { description: "Product retrieved" },
          404: { description: "Product not found" },
        },
      },

      put: {
        tags: ["Products"],
        summary: "Update product",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ProductUpdate" },
            },
          },
        },
        responses: {
          200: { description: "Product updated" },
          404: { description: "Product not found" },
        },
      },

      delete: {
        tags: ["Products"],
        summary: "Delete product",
        responses: {
          200: { description: "Product deleted" },
          404: { description: "Product not found" },
        },
      },
    },

    "/users/register": {
      post: {
        tags: ["Users"],
        summary: "Register a new user",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/RegisterInput" },
            },
          },
        },
        responses: {
          201: { description: "User registered" },
          400: { description: "Validation failed" },
        },
      },
    },

    "/users/login": {
      post: {
        tags: ["Users"],
        summary: "Login using JWT",
        description:
          "Returns an access token and sets the refresh token in an HttpOnly cookie.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/LoginInput" },
            },
          },
        },
        responses: {
          200: {
            description: "Login successful. Refresh cookie is set.",
          },
          401: { description: "Invalid credentials" },
        },
      },
    },

    "/users/refresh": {
      post: {
        tags: ["Users"],
        summary: "Refresh access token",
        description:
          "Uses the refreshToken cookie and rotates the refresh token.",
        security: [{ refreshCookie: [] }],
        responses: {
          200: { description: "New access token issued" },
          401: { description: "Invalid or expired refresh token" },
        },
      },
    },

    "/users/logout": {
      post: {
        tags: ["Users"],
        summary: "Logout and revoke refresh token family",
        security: [{ refreshCookie: [] }],
        responses: {
          200: { description: "Logged out successfully" },
        },
      },
    },

    "/users/login-session": {
      post: {
        tags: ["Users"],
        summary: "Login using a server-side session",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/LoginInput" },
            },
          },
        },
        responses: {
          200: { description: "Session created and cookie set" },
          401: { description: "Invalid credentials" },
        },
      },
    },

    "/users/me": {
      get: {
        tags: ["Users"],
        summary: "Get current JWT authenticated user",
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: "Current user" },
          401: { description: "Authentication required" },
        },
      },
    },

    "/users/admin": {
      get: {
        tags: ["Users"],
        summary: "Admin dashboard using JWT",
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: "Admin dashboard" },
          401: { description: "Authentication required" },
          403: { description: "Admin role required" },
        },
      },
    },

    "/users/me-session": {
      get: {
        tags: ["Users"],
        summary: "Get current session user",
        security: [{ sessionCookie: [] }],
        responses: {
          200: { description: "Current session user" },
          401: { description: "Session authentication required" },
        },
      },
    },

    "/users/logout-session": {
      post: {
        tags: ["Users"],
        summary: "Destroy current session",
        security: [{ sessionCookie: [] }],
        responses: {
          200: { description: "Session destroyed" },
        },
      },
    },

    "/users/admin-session": {
      get: {
        tags: ["Users"],
        summary: "Admin dashboard using session",
        security: [{ sessionCookie: [] }],
        responses: {
          200: { description: "Admin dashboard" },
          401: { description: "Session authentication required" },
          403: { description: "Admin role required" },
        },
      },
    },

    "/purchases": {
      post: {
        tags: ["Purchases"],
        summary: "Purchase a product",
        description:
          "The authenticated user purchases a product. Stock is handled by the backend.",
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/PurchaseInput" },
            },
          },
        },
        responses: {
          201: { description: "Purchase completed" },
          401: { description: "Authentication required" },
          400: { description: "Invalid purchase data" },
        },
      },
    },

    "/purchases/my-purchases": {
      get: {
        tags: ["Purchases"],
        summary: "Get purchases belonging to the authenticated user",
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: "User purchases retrieved" },
          401: { description: "Authentication required" },
        },
      },
    },
  },
};

module.exports = swaggerDocument;

