
const { ObjectId } = require("mongodb")
const connectMongo = require("../config/databse_config")
const AppError = require("../errors/error")

class ProductModel {

    getCollection = async () => {
        const db = await connectMongo()
        return db.collection("products")
    }

    validateObjsctId = (id) => {
        return typeof id === "string" && ObjectId.isValid(id)
    }

    getAllProducts = async (options = {}) => {
        const collection = await this.getCollection()

        const page = Math.max(1, Number(options.page) || 1)
        const limit = Math.min(100, Math.max(1, Number(options.limit) || 20))
        const skip = (page - 1) * limit

        const [products, total] = await Promise.all([
            collection.find({}).skip(skip).limit(limit).toArray(),
            collection.countDocuments({})
        ])

        return {
            products,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        }
    }

    getById = async (id) => {
        if (!this.validateObjsctId(id)) {
            throw new AppError("Invalid product ID", 400, "INVALID_PRODUCT_ID")
        }

        const collection = await this.getCollection()

        return collection.findOne({
            _id: new ObjectId(id)
        })
    }

    getByPhoneName = async (phonename) => {
        const collection = await this.getCollection()
        return collection.findOne({ phonename })
    }

    addProduct = async (data) => {
        const collection = await this.getCollection()
        const now = new Date()

        return collection.insertOne({
            ...data,
            createdAt: now,
            updatedAt: now
        })
    }

    updateProduct = async (id, data) => {
        if (!this.validateObjsctId(id)) {
            throw new AppError("Invalid product ID", 400, "INVALID_PRODUCT_ID")
        }

        const collection = await this.getCollection()

        return collection.updateOne(
            { _id: new ObjectId(id) },
            {
                $set: {
                    ...data,
                    updatedAt: new Date()
                }
            }
        )
    }

    deleteProduct = async (id) => {
        if (!this.validateObjsctId(id)) {
            throw new AppError("Invalid product ID", 400, "INVALID_PRODUCT_ID")
        }

        const collection = await this.getCollection()
        return collection.deleteOne({ _id: new ObjectId(id) })
    }

    compareProducts = async (ids) => {
        if (
            !Array.isArray(ids) ||
            ids.length !== 2 ||
            ids.some(id => !this.validateObjsctId(id)) ||
            ids[0] === ids[1]
        ) {
            throw new AppError(
                "Two different valid product IDs are required",
                400,
                "INVALID_PRODUCT_IDS"
            )
        }

        const collection = await this.getCollection()

        const products = await collection.find({
            _id: {
                $in: ids.map(id => new ObjectId(id))
            }
        }).toArray()

        if (products.length !== 2) {
            throw new AppError(
                "One or both products not found",
                404,
                "PRODUCT_NOT_FOUND"
            )
        }

        return products
    }

    increaseStock = async (id, sku, quantity) => {
        if (!this.validateObjsctId(id)) {
            throw new AppError("Invalid product ID", 400, "INVALID_PRODUCT_ID")
        }

        const collection = await this.getCollection()

        return collection.updateOne(
            {
                _id: new ObjectId(id),
                "variants.sku": sku
            },
            {
                $inc: { "variants.$.stock": quantity },
                $set: { updatedAt: new Date() }
            }
        )
    }

    decreaseStock = async (id, sku, quantity) => {
        if (!this.validateObjsctId(id)) {
            throw new AppError("Invalid product ID", 400, "INVALID_PRODUCT_ID")
        }

        const collection = await this.getCollection()

        return collection.updateOne(
            {
                _id: new ObjectId(id),
                variants: {
                    $elemMatch: {
                        sku,
                        stock: { $gte: quantity }
                    }
                }
            },
            {
                $inc: { "variants.$.stock": -quantity },
                $set: { updatedAt: new Date() }
            }
        )
    }

    getStock = async (id, sku) => {
        if (!this.validateObjsctId(id)) {
            throw new AppError("Invalid product ID", 400, "INVALID_PRODUCT_ID")
        }

        const collection = await this.getCollection()

        const product = await collection.findOne(
            {
                _id: new ObjectId(id),
                "variants.sku": sku
            },
            {
                projection: {
                    variants: { $elemMatch: { sku } }
                }
            }
        )

        if (!product) {
            throw new AppError(
                "Product or variant not found",
                404,
                "PRODUCT_NOT_FOUND"
            )
        }

        return product.variants[0].stock ?? 0
    }
}

module.exports = new ProductModel()