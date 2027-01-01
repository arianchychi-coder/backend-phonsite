jest.mock("../config/databse_config", () => jest.fn());

const { ObjectId } = require("mongodb");
const connectMongo = require("../config/databse_config");
const AddressModel = require("../models/address_model");

const userId = "507f1f77bcf86cd799439011";
const addressId = "507f1f77bcf86cd799439012";
const nextAddressId = "507f1f77bcf86cd799439013";

function mockCollection(collection) {
  connectMongo.mockResolvedValue({
    collection: jest.fn().mockReturnValue(collection)
  });

  return collection;
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("AddressModel.addAddress", () => {
  test("creates a default initial address and clears other defaults", async () => {
    const collection = mockCollection({
      updateMany: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
      insertOne: jest.fn().mockResolvedValue({ insertedId: new ObjectId(addressId) })
    });

    await AddressModel.addAddress(
      userId,
      "خانه",
      "تهران",
      "1234567890",
      "خیابان ولیعصر",
      true,
      true
    );

    expect(collection.updateMany).toHaveBeenCalledWith(
      { userId: new ObjectId(userId) },
      { $set: { isDefault: false } }
    );
    expect(collection.insertOne).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: new ObjectId(userId),
        title: "خانه",
        city: "تهران",
        postcode: "1234567890",
        fullAddress: "خیابان ولیعصر",
        isDefault: true,
        isInitial: true,
        createdAt: expect.any(Date),
        updatedAt: expect.any(Date)
      })
    );
  });
});

describe("AddressModel.getAddress", () => {
  test("returns addresses ordered by creation time", async () => {
    const findResult = {
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      toArray: jest.fn().mockResolvedValue([])
    };
    const collection = mockCollection({
      find: jest.fn().mockReturnValue(findResult),
      countDocuments: jest.fn().mockResolvedValue(0)
    });

    await AddressModel.getAddress(userId, { page: 1, limit: 100 });

    expect(collection.find).toHaveBeenCalledWith({ userId: new ObjectId(userId) });
    expect(findResult.sort).toHaveBeenCalledWith({ createdAt: 1, _id: 1 });
  });
});

describe("AddressModel.deleteAddress", () => {
  test("prevents deleting the initial address", async () => {
    const collection = mockCollection({
      findOne: jest.fn().mockResolvedValue({
        _id: new ObjectId(addressId),
        userId: new ObjectId(userId),
        isInitial: true
      }),
      deleteOne: jest.fn()
    });

    await expect(AddressModel.deleteAddress(addressId, userId)).rejects.toMatchObject({
      statusCode: 403,
      code: "INITIAL_ADDRESS_LOCKED"
    });

    expect(collection.deleteOne).not.toHaveBeenCalled();
  });

  test("returns zero deleted count when address does not belong to the user", async () => {
    const collection = mockCollection({
      findOne: jest.fn().mockResolvedValue(null),
      deleteOne: jest.fn()
    });

    await expect(AddressModel.deleteAddress(addressId, userId)).resolves.toEqual({
      deletedCount: 0
    });
    expect(collection.deleteOne).not.toHaveBeenCalled();
  });

  test("deletes a regular default address and promotes the oldest remaining address", async () => {
    const nextAddress = {
      _id: new ObjectId(nextAddressId),
      userId: new ObjectId(userId),
      isDefault: false
    };
    const collection = mockCollection({
      findOne: jest
        .fn()
        .mockResolvedValueOnce({
          _id: new ObjectId(addressId),
          userId: new ObjectId(userId),
          isDefault: true,
          isInitial: false
        })
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(nextAddress),
      deleteOne: jest.fn().mockResolvedValue({ deletedCount: 1 }),
      updateOne: jest.fn().mockResolvedValue({ modifiedCount: 1 })
    });

    await expect(AddressModel.deleteAddress(addressId, userId)).resolves.toEqual({
      deletedCount: 1
    });

    expect(collection.deleteOne).toHaveBeenCalledWith({
      _id: new ObjectId(addressId),
      userId: new ObjectId(userId)
    });
    expect(collection.updateOne).toHaveBeenCalledWith(
      { _id: nextAddress._id },
      { $set: { isDefault: true, updatedAt: expect.any(Date) } }
    );
  });
});
