
const { ObjectId } = require("mongodb");
const connectMongo = require("../config/databse_config");

class SessionModel {

    getCollection = async () => {
        const db = await connectMongo();
        return db.collection("sessions");
    };

    createIndexes = async () => {
        const collection = await this.getCollection();

        return collection.createIndexes([
            {
                key: { userId: 1 },
                name: "user_sessions"
            },
            {
                key: { tokenHash: 1 },
                unique: true,
                name: "unique_token_hash"
            },
            {
                key: { familyId: 1 },
                name: "session_family"
            },
            {
                key: { expiresAt: 1 },
                expireAfterSeconds: 0,
                name: "session_expiration"
            }
        ]);
    };

    create = async (data) => {
        const collection = await this.getCollection();

        const now = new Date();

        const session = {
            userId: new ObjectId(data.userId),
            familyId: data.familyId,
            tokenHash: data.tokenHash,
            usedTokenHashes: [],
            expiresAt: data.expiresAt,
            absoluteExpiresAt: data.absoluteExpiresAt,
            createdAt: now,
            updatedAt: now,
            revokedAt: null
        };

        const result = await collection.insertOne(session);

        return { ...session, _id: result.insertedId };
    };

    getByAnyTokenHash = async (tokenHash) => {
        const collection = await this.getCollection();

        return collection.findOne({
            $or: [
                { tokenHash },
                { usedTokenHashes: tokenHash }
            ]
        });
    };

    rotate = async (oldHash, newHash, newExpiresAt) => {
        const collection = await this.getCollection();
        const now = new Date();

        const result = await collection.findOneAndUpdate(
            {
                tokenHash: oldHash,
                revokedAt: null,
                expiresAt: { $gt: now },
                absoluteExpiresAt: { $gt: now }
            },
            {
                $set: {
                    tokenHash: newHash,
                    expiresAt: newExpiresAt,
                    updatedAt: now
                },
                $push: {
                    usedTokenHashes: oldHash
                }
            },
            {
                returnDocument: "after"
            }
        );

        return result?.value ?? result;
    };

    revokeFamily = async (familyId) => {
        const collection = await this.getCollection();

        return collection.updateMany(
            { familyId, revokedAt: null },
            {
                $set: {
                    revokedAt: new Date(),
                    updatedAt: new Date()
                }
            }
        );
    };

    revokeAllByUserId = async (userId) => {
        const collection = await this.getCollection();

        return collection.updateMany(
            {
                userId: new ObjectId(userId),
                revokedAt: null
            },
            {
                $set: {
                    revokedAt: new Date(),
                    updatedAt: new Date()
                }
            }
        );
    };
}

module.exports = new SessionModel();
