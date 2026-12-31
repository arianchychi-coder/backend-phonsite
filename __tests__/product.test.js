
const request = require("supertest");

const fs = require("fs/promises");
const path = require("path");

jest.mock("../models/product_model", () => ({
  getAllProducts: jest.fn(),
  getById: jest.fn(),
  addProduct: jest.fn(),
  updateProduct: jest.fn(),
  deleteProduct: jest.fn(),
  increaseStock: jest.fn(),
  decreaseStock: jest.fn(),
  getStock: jest.fn()
}));

jest.mock("../models/auth_model", () => ({
  getById: jest.fn()
}));

jest.mock("../services/token_service", () => ({
  createAccessToken: jest.fn(),
  createRefreshToken: jest.fn(),
  hashRefreshToken: jest.fn(),
  getRefreshTokenExpiration: jest.fn(),
  verifyAccessToken: jest.fn()
}));

const ProductModel = require("../models/product_model");
const AuthModel = require("../models/auth_model");
const tokenService = require("../services/token_service");
const app = require("../app");

const PRODUCT_ID = "6b36552ad9f3cb9515fcf4dd";

const IMAGE_DIR = path.join(
  process.cwd(),
  "public/products/images"
);

const validProduct = {
  phonename: "iphone 15",
  categori: "mobile",
  bage: "apple",
  like: "",
  title: "iphone 15 128gb",
  desc: "demo iphone for cart testing",
  price: "2500",
  variants: [{
    color: "black",
    storage: "128GB",
    ram: "6GB",
    sku: "IPH15-BLK-128",
    stock: 10
  }]
};

const adminUser = {
  _id: "admin-id",
  role: "admin"
};

const user = {
  _id: "user-id",
  role: "user"
};

// هر درخواست همراه با توکن
const agent = (method, url) =>
  request(app)[method](url)
    .set("Authorization", "Bearer valid-access-token");

beforeEach(() => {
  jest.clearAllMocks();

  tokenService.verifyAccessToken.mockReturnValue({
    sub: "admin-id"
  });

  AuthModel.getById.mockResolvedValue(adminUser);

  ProductModel.getAllProducts.mockResolvedValue({
    users: [],
    pagination: {
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 0
    }
  });

  ProductModel.getById.mockResolvedValue({
    _id: PRODUCT_ID,
    ...validProduct,
    images: "old-image.jpg"
  });

  ProductModel.addProduct.mockResolvedValue({
    insertedId: PRODUCT_ID
  });

  ProductModel.updateProduct.mockResolvedValue({
    matchedCount: 1,
    modifiedCount: 1
  });

  ProductModel.deleteProduct.mockResolvedValue({
    deletedCount: 1
  });

  ProductModel.increaseStock.mockResolvedValue({
    matchedCount: 1,
    modifiedCount: 1
  });

  ProductModel.decreaseStock.mockResolvedValue({
    matchedCount: 1,
    modifiedCount: 1
  });

  ProductModel.getStock.mockResolvedValue(10);
});

describe("PRODUCT ROUTES", () => {

  test("should reject request without token", async () => {
    const res = await request(app).get("/allproducts");

    expect(res.status).toBe(401);
  });

  test("should reject non-admin user", async () => {
    AuthModel.getById.mockResolvedValue(user);

    const res = await agent("get", "/allproducts");

    expect(res.status).toBe(403);
    expect(ProductModel.getAllProducts).not.toHaveBeenCalled();
  });

  test("should return all products for admin", async () => {
    ProductModel.getAllProducts.mockResolvedValue({
      users: [{
        _id: { toString: () => PRODUCT_ID },
        ...validProduct,
        images: "phone.jpg"
      }],
      pagination: {
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1
      }
    });

    const res = await agent("get", "/allproducts");

    expect(res.status).toBe(200);
    expect(res.body.users).toHaveLength(1);
    expect(res.body.users[0].id).toBe(PRODUCT_ID);
  });

  test("should pass pagination parameters", async () => {
    await agent("get", "/allproducts?page=2&limit=5");

    expect(ProductModel.getAllProducts).toHaveBeenCalledWith({
      page: 2,
      limit: 5
    });
  });

  test("should add product successfully", async () => {
    const res = await agent("post", "/addproducts")
      .send(validProduct);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(ProductModel.addProduct).toHaveBeenCalledTimes(1);
  });

  test("should reject invalid product data", async () => {
    const res = await agent("post", "/addproducts")
      .send({
        ...validProduct,
        phonename: "ab"
      });

    expect(res.status).toBe(400);
    expect(ProductModel.addProduct).not.toHaveBeenCalled();
  });

  test("should update product successfully", async () => {
    ProductModel.getById
      .mockResolvedValueOnce({
        _id: PRODUCT_ID,
        ...validProduct,
        images: "old-image.jpg"
      })
      .mockResolvedValueOnce({
        _id: PRODUCT_ID,
        ...validProduct,
        images: "old-image.jpg"
      });

    const res = await agent(
      "put",
      `/updateproducts/${PRODUCT_ID}`
    ).send(validProduct);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(ProductModel.updateProduct).toHaveBeenCalled();
  });

  test("should reject invalid variants JSON", async () => {
    const res = await agent(
      "put",
      `/updateproducts/${PRODUCT_ID}`
    )
      .field("phonename", "iphone 15")
      .field("categori", "mobile")
      .field("bage", "apple")
      .field("title", "iphone 15 128gb")
      .field("desc", "demo iphone for cart testing")
      .field("price", "2500")
      .field("variants", "invalid-json");

    expect(res.status).toBe(400);
    expect(ProductModel.updateProduct).not.toHaveBeenCalled();
  });

  test("should delete product successfully", async () => {
    const res = await agent(
      "delete",
      `/deleteproducts/${PRODUCT_ID}`
    );

    expect(res.status).toBe(200);
    expect(ProductModel.deleteProduct).toHaveBeenCalledWith(PRODUCT_ID);
  });

  test("should increase stock successfully", async () => {
    const res = await agent(
      "patch",
      `/increase-stock/${PRODUCT_ID}`
    ).send({
      sku: "IPH15-BLK-128",
      quantity: 5
    });

    expect(res.status).toBe(200);
    expect(ProductModel.increaseStock).toHaveBeenCalledWith(
      PRODUCT_ID,
      "IPH15-BLK-128",
      5
    );
  });

  test("should reject invalid increase quantity", async () => {
    const res = await agent(
      "patch",
      `/increase-stock/${PRODUCT_ID}`
    ).send({
      sku: "IPH15-BLK-128",
      quantity: -2
    });

    expect(res.status).toBe(400);
    expect(ProductModel.increaseStock).not.toHaveBeenCalled();
  });

  test("should decrease stock successfully", async () => {
    const res = await agent(
      "patch",
      `/decrease-stock/${PRODUCT_ID}`
    ).send({
      sku: "IPH15-BLK-128",
      quantity: 2
    });

    expect(res.status).toBe(200);
    expect(ProductModel.decreaseStock).toHaveBeenCalledWith(
      PRODUCT_ID,
      "IPH15-BLK-128",
      2
    );
  });

  test("should reject insufficient stock", async () => {
    ProductModel.decreaseStock.mockResolvedValue({
      matchedCount: 0,
      modifiedCount: 0
    });

    const res = await agent(
      "patch",
      `/decrease-stock/${PRODUCT_ID}`
    ).send({
      sku: "IPH15-BLK-128",
      quantity: 20
    });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("INSUFFICIENT_STOCK");
  });

  test("should return stock successfully", async () => {
    const res = await agent(
      "get",
      `/stock/${PRODUCT_ID}`
    ).query({
      sku: "IPH15-BLK-128"
    });

    expect(res.status).toBe(200);
    expect(res.body.stock).toBe(10);
  });

  test("should reject non-admin stock request", async () => {
    AuthModel.getById.mockResolvedValue(user);

    const res = await agent(
      "get",
      `/stock/${PRODUCT_ID}`
    ).query({
      sku: "IPH15-BLK-128"
    });

    expect(res.status).toBe(403);
    expect(ProductModel.getStock).not.toHaveBeenCalled();
  });


test("should upload new image and delete old image", async () => {
  await fs.mkdir(IMAGE_DIR, { recursive: true });

  const oldImage = "jest-old-image.png";
  const oldImagePath = path.join(IMAGE_DIR, oldImage);

  await fs.writeFile(oldImagePath, "old image");

  ProductModel.getById
    .mockResolvedValueOnce({
      _id: PRODUCT_ID,
      ...validProduct,
      images: oldImage
    })
    .mockResolvedValueOnce({
      _id: PRODUCT_ID,
      ...validProduct,
      images: "new-image.png"
    });

  let newImagePath;

  try {
    const res = await agent(
      "put",
      `/updateproducts/${PRODUCT_ID}`
    )
      .field("phonename", validProduct.phonename)
      .field("categori", validProduct.categori)
      .field("bage", validProduct.bage)
      .field("like", validProduct.like)
      .field("title", validProduct.title)
      .field("desc", validProduct.desc)
      .field("price", validProduct.price)
      .field("variants", JSON.stringify(validProduct.variants))
      .attach(
        "image",
        Buffer.from("fake png image"),
        {
          filename: "new-image.png",
          contentType: "image/png"
        }
      );

    expect(res.status).toBe(200);
    expect(ProductModel.updateProduct).toHaveBeenCalled();

    const updateData = ProductModel.updateProduct.mock.calls[0][1];
    newImagePath = path.join(IMAGE_DIR, updateData.images);

    await expect(fs.access(newImagePath)).resolves.toBeUndefined();
    await expect(fs.access(oldImagePath)).rejects.toThrow();

  } finally {
    if (newImagePath) {
      await fs.rm(newImagePath, { force: true });
    }

    await fs.rm(oldImagePath, { force: true });
  }
});


});
