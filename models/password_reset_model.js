const { ObjectId } = require("mongodb");
const connectMongo = require("../config/databse_config");

class PasswordResetModel {
  getCollection = async () => {
    const db = await connectMongo();
    return db.collection("password_resets");
  };

  createIndexes = async () => {
    const collection = await this.getCollection();

    return collection.createIndexes([
      { key: { tokenHash: 1 }, unique: true, name: "unique_reset_token" },
      { key: { userId: 1 }, name: "password_reset_user" },
      {
        key: { expiresAt: 1 },
        expireAfterSeconds: 0,
        name: "password_reset_expiration"
      }
    ]);
  };

  create = async (data) => {
    const collection = await this.getCollection();

    const now = new Date();

    const reset = {
      userId: new ObjectId(data.userId),
      tokenHash: data.tokenHash,
      expiresAt: data.expiresAt,
      attempts: 0,
      consumedAt: null,
      createdAt: now
    };

    const result = await collection.insertOne(reset);

    return { ...reset, _id: result.insertedId };
  };

  getByTokenHash = async (tokenHash) => {
    const collection = await this.getCollection();

    return collection.findOne({
      tokenHash,
      consumedAt: null,
      expiresAt: { $gt: new Date() }
    });
  };

  consume = async (id) => {
    const collection = await this.getCollection();

    return collection.updateOne(
      {
        _id: new ObjectId(id),
        consumedAt: null,
        expiresAt: { $gt: new Date() }
      },
      { $set: { consumedAt: new Date() } }
    );
  };

  deleteByUserId = async (userId) => {
    const collection = await this.getCollection();

    return collection.deleteMany({
      userId: new ObjectId(userId)
    });
  };
}

module.exports = new PasswordResetModel();