
const request = require("supertest");
const crypto = require("crypto");

jest.mock("../config/databse_config", () => jest.fn().mockResolvedValue({}));

// =========================
// MOCKS
// =========================

jest.mock("../models/auth_model", () => ({
  getByPhone: jest.fn(),
  addInfo: jest.fn(),
  getById: jest.fn(),
  getAll: jest.fn(),
  update: jest.fn(),
  delete: jest.fn()
}));

jest.mock("../models/address_model", () => ({
  addAddress: jest.fn(),
  getAddress: jest.fn(),
  updateAddress: jest.fn(),
  deleteAddress: jest.fn()
}));

jest.mock("../models/session_model", () => ({
  create: jest.fn(),
  getByAnyTokenHash: jest.fn(),
  revokeFamily: jest.fn(),
  rotate: jest.fn(),
  revokeAllByUserId: jest.fn()
}));

jest.mock("../models/password_reset_model", () => ({
  create: jest.fn(),
  getByTokenHash: jest.fn(),
  consume: jest.fn(),
  deleteByUserId: jest.fn()
}));

jest.mock("bcrypt", () => ({
  hash: jest.fn(),
  compare: jest.fn()
}));

jest.mock("../services/token_service", () => ({
  createAccessToken: jest.fn().mockReturnValue("mock-access-token"),
  createRefreshToken: jest.fn().mockReturnValue("mock-refresh-token"),
  hashRefreshToken: jest.fn().mockReturnValue("mock-refresh-hash"),
  getRefreshTokenExpiration: jest.fn().mockReturnValue(
    new Date("2027-01-01")
  ),
  verifyAccessToken: jest.fn().mockReturnValue({
    sub: "user-id"
  })
}));

// =========================
// IMPORTS
// =========================

const AuthModel = require("../models/auth_model");
const AddressModel = require("../models/address_model");
const SessionModel = require("../models/session_model");
const PasswordResetModel = require("../models/password_reset_model");
const bcrypt = require("bcrypt");
const tokenService = require("../services/token_service");
const app = require("../app");

// =========================
// TEST DATA
// =========================

const validRegisterData = {
  name: "ali",
  lname: "ahmadi",
  phone: "09123456789",
  adress: "Tehran",
  city: "Tehran",
  postcode: "1234567890",
  birthday: "2000-01-01",
  password: "Password123",
  confirmPassword: "Password123"
};

const validLoginData = {
  identifier: "09123456789",
  password: "Password123"
};

const validUser = {
  _id: "user-id",
  phone: "09123456789",
  password: "hashed-password",
  name: "ali",
  lname: "ahmadi",
  role: "user"
};

const validResetToken = "a".repeat(64);

const getResetTokenHash = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

// =========================
// BEFORE EACH
// =========================

beforeEach(() => {
  jest.clearAllMocks();

  AuthModel.getByPhone.mockResolvedValue(null);

  AuthModel.addInfo.mockResolvedValue({
    insertedId: {
      toString: () => "mock-id"
    }
  });

  AuthModel.getById.mockResolvedValue({
    _id: "user-id",
    name: "ali",
    password: "hashed-password",
    role: "user"
  });

  AddressModel.addAddress.mockResolvedValue({
    insertedId: {
      toString: () => "mock-address-id"
    }
  });

  AuthModel.getAll.mockResolvedValue({
    users: [],
    pagination: {
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 0
    }
  });

  AuthModel.update.mockResolvedValue({
    modifiedCount: 1
  });

  AuthModel.delete.mockResolvedValue({
    deletedCount: 1
  });

  bcrypt.hash.mockResolvedValue("hashed-password");
  bcrypt.compare.mockResolvedValue(true);

  SessionModel.create.mockResolvedValue({});
  SessionModel.getByAnyTokenHash.mockResolvedValue(null);
  SessionModel.revokeFamily.mockResolvedValue({});
  SessionModel.rotate.mockResolvedValue(true);
  SessionModel.revokeAllByUserId.mockResolvedValue({});

  PasswordResetModel.create.mockResolvedValue({});
  PasswordResetModel.getByTokenHash.mockResolvedValue(null);
  PasswordResetModel.consume.mockResolvedValue({
    modifiedCount: 1
  });
  PasswordResetModel.deleteByUserId.mockResolvedValue({});

  tokenService.verifyAccessToken.mockReturnValue({
    sub: "user-id"
  });
});


// ==================================================
// REGISTER
// ==================================================

describe("POST /register", () => {

  test("should register successfully", async () => {
    const res = await request(app)
      .post("/register")
      .send(validRegisterData);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(AuthModel.getByPhone).toHaveBeenCalledWith(
      validRegisterData.phone
    );
    expect(bcrypt.hash).toHaveBeenCalled();
    expect(AuthModel.addInfo).toHaveBeenCalledTimes(1);
    expect(AddressModel.addAddress).toHaveBeenCalledWith(
      "mock-id",
      "خانه",
      validRegisterData.city,
      validRegisterData.postcode,
      validRegisterData.adress,
      true,
      true
    );
  });

  test("should roll back user when initial address creation fails", async () => {
    AddressModel.addAddress.mockResolvedValue({ insertedId: null });

    const res = await request(app)
      .post("/register")
      .send(validRegisterData);

    expect(res.status).toBe(500);
    expect(res.body.code).toBe("ADDRESS_CREATION_FAILED");
    expect(AuthModel.delete).toHaveBeenCalledWith("mock-id");
  });

  test("should reject mismatched passwords", async () => {
    const res = await request(app)
      .post("/register")
      .send({
        ...validRegisterData,
        confirmPassword: "Different123"
      });

    expect(res.status).toBe(400);
    expect(AuthModel.addInfo).not.toHaveBeenCalled();
  });

  test("should reject invalid phone", async () => {
    const res = await request(app)
      .post("/register")
      .send({
        ...validRegisterData,
        phone: "abc"
      });

    expect(res.status).toBe(400);
    expect(AuthModel.addInfo).not.toHaveBeenCalled();
  });

  test("should reject duplicate phone", async () => {
    AuthModel.getByPhone.mockResolvedValue(validUser);

    const res = await request(app)
      .post("/register")
      .send(validRegisterData);

    expect(res.status).toBe(409);
    expect(res.body.code).toBe("PHONE_ALREADY_EXISTS");
    expect(AuthModel.addInfo).not.toHaveBeenCalled();
  });

  test("should reject registration when insert fails", async () => {
    AuthModel.addInfo.mockResolvedValue({
      insertedId: null
    });

    const res = await request(app)
      .post("/register")
      .send(validRegisterData);

    expect(res.status).toBe(500);
    expect(AuthModel.getById).not.toHaveBeenCalled();
  });

  test("should reject registration when created user cannot be found", async () => {
    AuthModel.getById.mockResolvedValue(null);

    const res = await request(app)
      .post("/register")
      .send(validRegisterData);

    expect(res.status).toBe(500);
  });

});


// ==================================================
// LOGIN
// ==================================================

describe("POST /login", () => {

  test("should login successfully", async () => {
    AuthModel.getByPhone.mockResolvedValue(validUser);

    const res = await request(app)
      .post("/login")
      .send(validLoginData);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.accessToken).toBe("mock-access-token");
    expect(res.body.user.id).toBe("user-id");

    expect(SessionModel.create).toHaveBeenCalledTimes(1);
    expect(res.headers["set-cookie"]).toBeDefined();
  });

  test("should reject nonexistent user", async () => {
    AuthModel.getByPhone.mockResolvedValue(null);

    const res = await request(app)
      .post("/login")
      .send(validLoginData);

    expect(res.status).toBe(401);
    expect(res.body.code).toBe("INVALID_CREDENTIALS");
    expect(bcrypt.compare).not.toHaveBeenCalled();
  });

  test("should reject incorrect password", async () => {
    AuthModel.getByPhone.mockResolvedValue(validUser);
    bcrypt.compare.mockResolvedValue(false);

    const res = await request(app)
      .post("/login")
      .send(validLoginData);

    expect(res.status).toBe(401);
    expect(SessionModel.create).not.toHaveBeenCalled();
  });

  test("should reject invalid login data", async () => {
    const res = await request(app)
      .post("/login")
      .send({
        identifier: "",
        password: ""
      });

    expect(res.status).toBe(400);
  });

});


// ==================================================
// REFRESH
// ==================================================

describe("POST /refresh", () => {

  const createValidSession = () => ({
    userId: "user-id",
    familyId: "family-id",
    expiresAt: new Date(Date.now() + 86400000),
    absoluteExpiresAt: new Date(Date.now() + 86400000),
    usedTokenHashes: []
  });

  test("should reject missing refresh token", async () => {
    const res = await request(app).post("/refresh");

    expect(res.status).toBe(401);
    expect(res.body.code).toBe("REFRESH_TOKEN_REQUIRED");
  });

  test("should reject invalid refresh token", async () => {
    const res = await request(app)
      .post("/refresh")
      .set("Cookie", "refreshToken=invalid-token");

    expect(res.status).toBe(401);
    expect(res.body.code).toBe("INVALID_REFRESH_TOKEN");
  });

  test("should refresh token successfully", async () => {
    SessionModel.getByAnyTokenHash.mockResolvedValue(
      createValidSession()
    );

    AuthModel.getById.mockResolvedValue(validUser);

    const res = await request(app)
      .post("/refresh")
      .set("Cookie", "refreshToken=old-refresh-token");

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.accessToken).toBe("mock-access-token");
    expect(SessionModel.rotate).toHaveBeenCalledTimes(1);
    expect(res.headers["set-cookie"]).toBeDefined();
  });

  test("should reject expired session", async () => {
    SessionModel.getByAnyTokenHash.mockResolvedValue({
      ...createValidSession(),
      expiresAt: new Date(Date.now() - 1000)
    });

    const res = await request(app)
      .post("/refresh")
      .set("Cookie", "refreshToken=old-refresh-token");

    expect(res.status).toBe(401);
    expect(res.body.code).toBe("SESSION_EXPIRED");
    expect(SessionModel.revokeFamily).toHaveBeenCalledWith("family-id");
  });

  test("should reject absolutely expired session", async () => {
    SessionModel.getByAnyTokenHash.mockResolvedValue({
      ...createValidSession(),
      absoluteExpiresAt: new Date(Date.now() - 1000)
    });

    const res = await request(app)
      .post("/refresh")
      .set("Cookie", "refreshToken=old-refresh-token");

    expect(res.status).toBe(401);
    expect(res.body.code).toBe("SESSION_EXPIRED");
  });

  test("should reject revoked session", async () => {
    SessionModel.getByAnyTokenHash.mockResolvedValue({
      ...createValidSession(),
      revokedAt: new Date()
    });

    const res = await request(app)
      .post("/refresh")
      .set("Cookie", "refreshToken=old-refresh-token");

    expect(res.status).toBe(401);
    expect(res.body.code).toBe("SESSION_EXPIRED");
  });

  test("should detect refresh token reuse", async () => {
    SessionModel.getByAnyTokenHash.mockResolvedValue({
      ...createValidSession(),
      usedTokenHashes: ["mock-refresh-hash"]
    });

    const res = await request(app)
      .post("/refresh")
      .set("Cookie", "refreshToken=old-refresh-token");

    expect(res.status).toBe(401);
    expect(res.body.code).toBe("REFRESH_TOKEN_REUSED");
    expect(SessionModel.revokeFamily).toHaveBeenCalledWith("family-id");
  });

  test("should reject refresh when user does not exist", async () => {
    SessionModel.getByAnyTokenHash.mockResolvedValue(
      createValidSession()
    );

    AuthModel.getById.mockResolvedValue(null);

    const res = await request(app)
      .post("/refresh")
      .set("Cookie", "refreshToken=old-refresh-token");

    expect(res.status).toBe(401);
    expect(res.body.code).toBe("USER_NOT_FOUND");
    expect(SessionModel.revokeFamily).toHaveBeenCalledWith("family-id");
  });

  test("should detect rotation failure", async () => {
    const session = createValidSession();

    SessionModel.getByAnyTokenHash
      .mockResolvedValueOnce(session)
      .mockResolvedValueOnce(session);

    SessionModel.rotate.mockResolvedValue(false);

    const res = await request(app)
      .post("/refresh")
      .set("Cookie", "refreshToken=old-refresh-token");

    expect(res.status).toBe(401);
    expect(res.body.code).toBe("REFRESH_TOKEN_REUSED");
    expect(SessionModel.revokeFamily).toHaveBeenCalledWith("family-id");
  });

});


// ==================================================
// LOGOUT
// ==================================================

describe("POST /logout", () => {

  test("should logout successfully", async () => {
    SessionModel.getByAnyTokenHash.mockResolvedValue({
      userId: "user-id",
      familyId: "family-id"
    });

    const res = await request(app)
      .post("/logout")
      .set("Cookie", "refreshToken=old-refresh-token");

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(SessionModel.revokeFamily).toHaveBeenCalledWith("family-id");
    expect(res.headers["set-cookie"]).toBeDefined();
  });

  test("should logout without refresh token", async () => {
    const res = await request(app).post("/logout");

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(SessionModel.revokeFamily).not.toHaveBeenCalled();
  });

  test("should logout when session does not exist", async () => {
    SessionModel.getByAnyTokenHash.mockResolvedValue(null);

    const res = await request(app)
      .post("/logout")
      .set("Cookie", "refreshToken=invalid-token");

    expect(res.status).toBe(200);
    expect(SessionModel.revokeFamily).not.toHaveBeenCalled();
  });

});


// ==================================================
// FORGOT PASSWORD
// ==================================================

describe("POST /forgot-password", () => {

  test("should create reset request for existing user", async () => {
    AuthModel.getByPhone.mockResolvedValue(validUser);

    const res = await request(app)
      .post("/forgot-password")
      .send({
        phone: validUser.phone
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    expect(PasswordResetModel.deleteByUserId)
      .toHaveBeenCalledWith(validUser._id);

    expect(PasswordResetModel.create).toHaveBeenCalledTimes(1);

    const resetData = PasswordResetModel.create.mock.calls[0][0];

    expect(resetData.userId).toBe(validUser._id);
    expect(resetData.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(resetData.expiresAt).toBeInstanceOf(Date);
  });

  test("should return generic response for nonexistent user", async () => {
    AuthModel.getByPhone.mockResolvedValue(null);

    const res = await request(app)
      .post("/forgot-password")
      .send({
        phone: "09123456789"
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(PasswordResetModel.create).not.toHaveBeenCalled();
  });

  test("should reject missing phone", async () => {
    const res = await request(app)
      .post("/forgot-password")
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("INVALID_PHONE");
  });

});


// ==================================================
// RESET PASSWORD
// ==================================================

describe("POST /reset-password", () => {

  const validResetData = {
    phone: validUser.phone,
    resetToken: validResetToken,
    password: "NewPassword123",
    confirmPassword: "NewPassword123"
  };

  test("should reset password successfully", async () => {
    AuthModel.getByPhone.mockResolvedValue(validUser);

    PasswordResetModel.getByTokenHash.mockResolvedValue({
      _id: "reset-id",
      userId: validUser._id
    });

    const res = await request(app)
      .post("/reset-password")
      .send(validResetData);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    expect(PasswordResetModel.getByTokenHash)
      .toHaveBeenCalledWith(getResetTokenHash(validResetToken));

    expect(PasswordResetModel.consume)
      .toHaveBeenCalledWith("reset-id");

    expect(AuthModel.update).toHaveBeenCalled();
    expect(SessionModel.revokeAllByUserId)
      .toHaveBeenCalledWith(validUser._id);
  });

  test("should reject invalid reset data", async () => {
    const res = await request(app)
      .post("/reset-password")
      .send({
        ...validResetData,
        confirmPassword: "DifferentPassword"
      });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("INVALID_RESET_DATA");
  });

  test("should reject malformed reset token", async () => {
    const res = await request(app)
      .post("/reset-password")
      .send({
        ...validResetData,
        resetToken: "invalid"
      });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("INVALID_RESET_DATA");
  });

  test("should reject nonexistent user", async () => {
    AuthModel.getByPhone.mockResolvedValue(null);

    const res = await request(app)
      .post("/reset-password")
      .send(validResetData);

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("INVALID_RESET_TOKEN");
  });

  test("should reject invalid reset token", async () => {
    AuthModel.getByPhone.mockResolvedValue(validUser);
    PasswordResetModel.getByTokenHash.mockResolvedValue(null);

    const res = await request(app)
      .post("/reset-password")
      .send(validResetData);

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("INVALID_RESET_TOKEN");
    expect(AuthModel.update).not.toHaveBeenCalled();
  });

  test("should reject reset token belonging to another user", async () => {
    AuthModel.getByPhone.mockResolvedValue(validUser);

    PasswordResetModel.getByTokenHash.mockResolvedValue({
      _id: "reset-id",
      userId: "another-user"
    });

    const res = await request(app)
      .post("/reset-password")
      .send(validResetData);

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("INVALID_RESET_TOKEN");
    expect(PasswordResetModel.consume).not.toHaveBeenCalled();
  });

  test("should reject already consumed reset token", async () => {
    AuthModel.getByPhone.mockResolvedValue(validUser);

    PasswordResetModel.getByTokenHash.mockResolvedValue({
      _id: "reset-id",
      userId: validUser._id
    });

    PasswordResetModel.consume.mockResolvedValue({
      modifiedCount: 0
    });

    const res = await request(app)
      .post("/reset-password")
      .send(validResetData);

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("INVALID_RESET_TOKEN");
    expect(AuthModel.update).not.toHaveBeenCalled();
  });

});


// ==================================================
// CHANGE PASSWORD
// ==================================================

describe("PATCH /change-password", () => {

  const validChangeData = {
    currentPassword: "OldPassword123",
    newPassword: "NewPassword123",
    confirmPassword: "NewPassword123"
  };

  test("should reject request without access token", async () => {
    const res = await request(app)
      .patch("/change-password")
      .send(validChangeData);

    expect(res.status).toBe(401);
  });

  test("should change password successfully", async () => {
    const res = await request(app)
      .patch("/change-password")
      .set("Authorization", "Bearer valid-access-token")
      .send(validChangeData);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    expect(AuthModel.getById).toHaveBeenCalledWith("user-id");
    expect(bcrypt.compare).toHaveBeenCalled();
    expect(bcrypt.hash).toHaveBeenCalledWith(
      "NewPassword123",
      12
    );

    expect(AuthModel.update).toHaveBeenCalled();
    expect(SessionModel.revokeAllByUserId)
      .toHaveBeenCalledWith("user-id");
  });

  test("should reject incorrect current password", async () => {
    bcrypt.compare.mockResolvedValue(false);

    const res = await request(app)
      .patch("/change-password")
      .set("Authorization", "Bearer valid-access-token")
      .send(validChangeData);

    expect(res.status).toBe(401);
    expect(res.body.code).toBe("INVALID_PASSWORD");
    expect(AuthModel.update).not.toHaveBeenCalled();
  });

  test("should reject mismatched new passwords", async () => {
    const res = await request(app)
      .patch("/change-password")
      .set("Authorization", "Bearer valid-access-token")
      .send({
        ...validChangeData,
        confirmPassword: "DifferentPassword"
      });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("INVALID_PASSWORD_DATA");
  });

  test("should reject invalid access token", async () => {
    tokenService.verifyAccessToken.mockImplementation(() => {
      throw new Error("Invalid token");
    });

    const res = await request(app)
      .patch("/change-password")
      .set("Authorization", "Bearer invalid-token")
      .send(validChangeData);

    expect(res.status).toBe(401);
    expect(res.body.code).toBe("INVALID_ACCESS_TOKEN");
  });

  test("should reject when user does not exist", async () => {
    AuthModel.getById.mockResolvedValue(null);

    const res = await request(app)
      .patch("/change-password")
      .set("Authorization", "Bearer valid-access-token")
      .send(validChangeData);

    expect(res.status).toBe(404);
    expect(res.body.code).toBe("USER_NOT_FOUND");
  });

});


// ==================================================
// CURRENT USER PROFILE
// ==================================================

describe("GET /me", () => {

  const profileUser = {
    _id: "user-id",
    name: "ali",
    lname: "ahmadi",
    phone: "09123456789",
    adress: "Tehran",
    city: "Tehran",
    postcode: "1234567890",
    birthday: "2000-01-01",
    role: "user",
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-02")
  };

  test("should reject request without access token", async () => {
    const res = await request(app).get("/me");

    expect(res.status).toBe(401);
    expect(res.body.code).toBe("UNAUTHORIZED");
  });

  test("should return the authenticated user profile", async () => {
    AuthModel.getById.mockResolvedValue(profileUser);

    const res = await request(app)
      .get("/me")
      .set("Authorization", "Bearer valid-access-token");

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.user).toMatchObject({
      id: "user-id",
      name: "ali",
      lname: "ahmadi",
      phone: "09123456789",
      birthday: "2000-01-01",
      role: "user"
    });
    expect(res.body.user.password).toBeUndefined();
  });

  test("should reject when authenticated user does not exist", async () => {
    AuthModel.getById.mockResolvedValue(null);

    const res = await request(app)
      .get("/me")
      .set("Authorization", "Bearer valid-access-token");

    expect(res.status).toBe(404);
    expect(res.body.code).toBe("USER_NOT_FOUND");
  });

});


describe("PATCH /me", () => {

  const currentUser = {
    _id: "user-id",
    name: "ali",
    lname: "ahmadi",
    phone: "09123456789",
    birthday: "2000-01-01",
    role: "user"
  };

  const validUpdate = {
    name: "Sara",
    lname: "Mohammadi",
    phone: "09123456780",
    birthday: "1999-02-03"
  };

  test("should reject request without access token", async () => {
    const res = await request(app)
      .patch("/me")
      .send(validUpdate);

    expect(res.status).toBe(401);
  });

  test("should update the authenticated user profile", async () => {
    AuthModel.getById
      .mockResolvedValueOnce(currentUser)
      .mockResolvedValueOnce({
        ...currentUser,
        ...validUpdate,
        name: "sara",
        lname: "mohammadi"
      });

    const res = await request(app)
      .patch("/me")
      .set("Authorization", "Bearer valid-access-token")
      .send(validUpdate);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.user).toMatchObject({
      id: "user-id",
      name: "sara",
      lname: "mohammadi",
      phone: "09123456780",
      birthday: "1999-02-03"
    });
    expect(AuthModel.update).toHaveBeenCalledWith("user-id", {
      name: "sara",
      lname: "mohammadi",
      phone: "09123456780",
      birthday: "1999-02-03"
    });
  });

  test("should reject invalid profile data", async () => {
    const res = await request(app)
      .patch("/me")
      .set("Authorization", "Bearer valid-access-token")
      .send({ ...validUpdate, name: "a" });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("VALIDATION_ERROR");
    expect(AuthModel.update).not.toHaveBeenCalled();
  });

  test("should reject a phone already used by another account", async () => {
    AuthModel.getById.mockResolvedValue(currentUser);
    AuthModel.getByPhone.mockResolvedValue({ _id: "other-id" });

    const res = await request(app)
      .patch("/me")
      .set("Authorization", "Bearer valid-access-token")
      .send(validUpdate);

    expect(res.status).toBe(409);
    expect(res.body.code).toBe("PHONE_ALREADY_EXISTS");
    expect(AuthModel.update).not.toHaveBeenCalled();
  });

  test("should reject when user does not exist", async () => {
    AuthModel.getById.mockResolvedValue(null);

    const res = await request(app)
      .patch("/me")
      .set("Authorization", "Bearer valid-access-token")
      .send(validUpdate);

    expect(res.status).toBe(404);
    expect(res.body.code).toBe("USER_NOT_FOUND");
  });

});


// ==================================================
// GET USERS - ADMIN
// ==================================================

describe("GET /users", () => {

  test("should reject request without access token", async () => {
    const res = await request(app).get("/users");

    expect(res.status).toBe(401);
  });

  test("should reject invalid access token", async () => {
    tokenService.verifyAccessToken.mockImplementation(() => {
      throw new Error("Invalid token");
    });

    const res = await request(app)
      .get("/users")
      .set("Authorization", "Bearer invalid-token");

    expect(res.status).toBe(401);
    expect(res.body.code).toBe("INVALID_ACCESS_TOKEN");
  });

  test("should reject user without admin role", async () => {
    AuthModel.getById.mockResolvedValue({
      _id: "user-id",
      role: "user"
    });

    const res = await request(app)
      .get("/users")
      .set("Authorization", "Bearer valid-access-token");

    expect(res.status).toBe(403);
    expect(res.body.code).toBe("FORBIDDEN");
    expect(AuthModel.getAll).not.toHaveBeenCalled();
  });

  test("should reject when authenticated user does not exist", async () => {
    AuthModel.getById.mockResolvedValue(null);

    const res = await request(app)
      .get("/users")
      .set("Authorization", "Bearer valid-access-token");

    expect(res.status).toBe(401);
    expect(res.body.code).toBe("USER_NOT_FOUND");
  });

  test("should return users for admin", async () => {
    AuthModel.getById.mockResolvedValue({
      _id: "admin-id",
      role: "admin"
    });

    AuthModel.getAll.mockResolvedValue({
      users: [{
        _id: {
          toString: () => "user-id"
        },
        name: "ali",
        lname: "ahmadi",
        phone: "09123456789",
        adress: "Tehran",
        city: "Tehran",
        postcode: "1234567890",
        role: "user",
        createdAt: new Date()
      }],
      pagination: {
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1
      }
    });

    const res = await request(app)
      .get("/users")
      .set("Authorization", "Bearer valid-access-token");

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.users).toHaveLength(1);
    expect(res.body.users[0].id).toBe("user-id");
  });

  test("should pass pagination parameters", async () => {
    AuthModel.getById.mockResolvedValue({
      _id: "admin-id",
      role: "admin"
    });

    const res = await request(app)
      .get("/users?page=2&limit=5")
      .set("Authorization", "Bearer valid-access-token");

    expect(res.status).toBe(200);
    expect(AuthModel.getAll).toHaveBeenCalledWith({
      page: 2,
      limit: 5
    });
  });

});
