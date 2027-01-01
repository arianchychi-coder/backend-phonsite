const ProductModel = require("../models/product_model")
const AppError = require("../errors/error")
const asyncHandler = require("../utils/async_Handler")

const Joi = require("joi")
const fs = require("fs/promises")
const path = require("path")


const productFields = {
    phonename: Joi.string().trim().min(3).max(100).lowercase().required(),
    categori: Joi.string().trim().min(3).max(100).lowercase().required(),
    bage: Joi.string().trim().min(3).max(100).lowercase().required(),
    like: Joi.string().allow("").optional(),
    title: Joi.string().trim().min(3).max(100).lowercase().required(),
    desc: Joi.string().trim().min(3).max(100).lowercase().required(),
    price: Joi.string().required(),

    images: Joi.string().allow(null, "").optional(),

    variants: Joi.array().items(
        Joi.object({
            color: Joi.string().required(),
            storage: Joi.string().required(),
            ram: Joi.string().required(),
            sku: Joi.string().trim().required(),
            stock: Joi.number().integer().min(0).default(0)
        })
    ).min(1).required(),

    brand: Joi.string().trim().required(),
    displaySize: Joi.number().required(),
    refreshRate: Joi.number().required(),
    processor: Joi.string().required(),
    operatingSystem: Joi.string().required(),
    releaseYear: Joi.number().integer().required(),
    battery: Joi.number().required(),
    fastCharging: Joi.number().required(),
    wirelessCharging: Joi.boolean().required(),
    waterResistance: Joi.boolean().required(),
    network5G: Joi.boolean().required(),
    wifi: Joi.string().required(),
    removableBattery: Joi.boolean().required()
}

const addProductSchema = Joi.object(productFields)
const updateProductSchema = Joi.object(productFields)


const validate = (schema, data) => {
    const { error, value } = schema.validate(data, {
        abortEarly: false,
        stripUnknown: true,
        convert: true
    })

    if (error) {
        throw new AppError(
            "Validation failed",
            400,
            "VALIDATION_ERROR"
        )
    }

    return value
}


const getAllProducts = asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1)
    const limit = Math.min(
        100,
        Math.max(1, Number(req.query.limit) || 10)
    )

    const result = await ProductModel.getAllProducts({ page, limit })

    const products = result.products.map(({ _id, ...product }) => ({
        id: _id.toString(),
        ...product
    }))

    return res.status(200).json({
        success: true,
        products,
        pagination: result.pagination
    })
})


const addProduct = asyncHandler(async (req, res) => {
    const data = validate(addProductSchema, req.body ?? {})

    data.images = req.files?.image?.[0]?.filename || ""

    const result = await ProductModel.addProduct(data)

    if (!result.insertedId) {
        throw new AppError(
            "Failed to add product",
            500,
            "ADDPRODUCT_FAILED"
        )
    }

    return res.status(201).json({
        success: true,
        message: "Product added successfully",
        id: result.insertedId.toString()
    })
})


const updateProduct = asyncHandler(async (req, res) => {
    const { id } = req.params
    const body = { ...req.body }

    if (typeof body.variants === "string") {
        try {
            body.variants = JSON.parse(body.variants)
        } catch {
            throw new AppError(
                "Invalid variants JSON",
                400,
                "INVALID_VARIANTS"
            )
        }
    }

    const data = validate(updateProductSchema, body)

    const oldProduct = await ProductModel.getById(id)

    if (!oldProduct) {
        throw new AppError(
            "Product not found",
            404,
            "PRODUCT_NOT_FOUND"
        )
    }

    const gallery = req.files?.image?.[0]?.filename

    if (gallery) {
        data.images = gallery
    } else {
        data.images = oldProduct.images || ""
    }

    const result = await ProductModel.updateProduct(id, data)

    if (result.matchedCount === 0) {
        throw new AppError(
            "Product not found",
            404,
            "PRODUCT_NOT_FOUND"
        )
    }

    if (
        gallery &&
        oldProduct.images &&
        gallery !== oldProduct.images
    ) {
        const oldImagePath = path.join(
            process.cwd(),
            "public/products/images",
            oldProduct.images
        )

        await fs.unlink(oldImagePath).catch(() => {})
    }

    const updatedProduct = await ProductModel.getById(id)

    return res.status(200).json({
        success: true,
        message: "Product updated successfully",
        product: updatedProduct
    })
})


const deleteProduct = asyncHandler(async (req, res) => {
    const { id } = req.params

    const result = await ProductModel.deleteProduct(id)

    if (result.deletedCount === 0) {
        throw new AppError(
            "Product not found",
            404,
            "PRODUCT_NOT_FOUND"
        )
    }

    return res.status(200).json({
        success: true,
        message: "Product deleted successfully"
    })
})


const increaseStock = asyncHandler(async (req, res) => {
    const { id } = req.params
    const { sku, quantity } = req.body

    if (
        typeof sku !== "string" ||
        !Number.isInteger(quantity) ||
        quantity <= 0
    ) {
        throw new AppError(
            "Invalid SKU or quantity",
            400,
            "INVALID_QUANTITY"
        )
    }

    const result = await ProductModel.increaseStock(
        id,
        sku,
        quantity
    )

    if (result.matchedCount === 0) {
        throw new AppError(
            "Product or variant not found",
            404,
            "PRODUCT_NOT_FOUND"
        )
    }

    return res.status(200).json({
        success: true,
        message: "Stock increased successfully"
    })
})


const decreaseStock = asyncHandler(async (req, res) => {
    const { id } = req.params
    const { sku, quantity } = req.body

    if (
        typeof sku !== "string" ||
        !Number.isInteger(quantity) ||
        quantity <= 0
    ) {
        throw new AppError(
            "Invalid SKU or quantity",
            400,
            "INVALID_QUANTITY"
        )
    }

    const result = await ProductModel.decreaseStock(
        id,
        sku,
        quantity
    )

    if (result.matchedCount === 0) {
        throw new AppError(
            "Product not found or insufficient stock",
            400,
            "INSUFFICIENT_STOCK"
        )
    }

    return res.status(200).json({
        success: true,
        message: "Stock decreased successfully"
    })
})


const getStock = asyncHandler(async (req, res) => {
    const { id } = req.params
    const { sku } = req.query

    if (typeof sku !== "string" || !sku.trim()) {
        throw new AppError(
            "SKU is required",
            400,
            "INVALID_SKU"
        )
    }

    const stock = await ProductModel.getStock(id, sku)

    return res.status(200).json({
        success: true,
        stock
    })
})


const compareProducts = asyncHandler(async (req, res) => {
    const { ids } = req.query

    if (typeof ids !== "string") {
        throw new AppError(
            "Two product IDs are required",
            400,
            "INVALID_PRODUCT_IDS"
        )
    }

    const productIds = ids.split(",").map(id => id.trim())

    if (
        productIds.length !== 2 ||
        !productIds[0] ||
        !productIds[1] ||
        productIds[0] === productIds[1]
    ) {
        throw new AppError(
            "Two different product IDs are required",
            400,
            "INVALID_PRODUCT_IDS"
        )
    }

    const products = await ProductModel.compareProducts(productIds)

    return res.status(200).json({
        success: true,
        products
    })
})


module.exports = {
    getAllProducts,addProduct,updateProduct,deleteProduct,increaseStock,decreaseStock,getStock,compareProducts
}