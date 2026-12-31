const ProductModel = require("../models/product_model")
const AppError = require("../errors/error")
const asyncHandler = require("../utils/async_Handler")


const Joi = require("joi")
const fs = require("fs/promises")
const path = require("path")


const addProductSchema = Joi.object({
    phonename:Joi.string().trim().min(3).max(100).lowercase().required(),
    categori:Joi.string().trim().min(3).max(100).lowercase().required(),
    bage:Joi.string().trim().min(3).max(100).lowercase().required(),
    like:Joi.string().allow("").optional(),
    title:Joi.string().trim().min(3).max(100).lowercase().required(),
    desc:Joi.string().trim().min(3).max(100).lowercase().required(),
    price:Joi.string().required(),
    image:Joi.string().allow(null,""),
    variants:Joi.array().items(Joi.object({
        color:Joi.string().required(),
        storage:Joi.string().required(),
        ram:Joi.string().required(),
        sku:Joi.string().trim().required(),
        stock:Joi.number().integer().min(0).default(0)
    }))
})


const updateProductSchema = Joi.object({
    phonename:Joi.string().trim().min(3).max(100).lowercase().required(),
    categori:Joi.string().trim().min(3).max(100).lowercase().required(),
    bage:Joi.string().trim().min(3).max(100).lowercase().required(),
    like:Joi.string().allow("").optional(),
    title:Joi.string().trim().min(3).max(100).lowercase().required(),
    desc:Joi.string().trim().min(3).max(100).lowercase().required(),
    price:Joi.string().required(),
    image:Joi.string().allow(null,""),
    variants:Joi.array().items(Joi.object({
        color:Joi.string().required(),
        storage:Joi.string().required(),
        ram:Joi.string().required(),
        sku:Joi.string().trim().required(),
        //موحودی
        stock:Joi.number().integer().min(0).default(0)
    }))
})


const validate = (schema, data) => {
    const { error, value } = schema.validate(data, {
        abortEarly: false,
        stripUnknown: true
    })

    if (error) {
        console.log("VALIDATION DETAILS:", error.details)
        throw new AppError("Validation failed", 400, "VALIDATION_ERROR")
    }

    return value
}




const getAllProducts = async(req,res)=>{

    const page = Number(req.query.page) || 1
    const limit = Number(req.query.limit)

    const result = await ProductModel.getAllProducts({page,limit})

    const users = result.users.map(user=>({
        id:user._id.toString(),
        phonename:user.phonename,
        categori:user.categori,
        bage:user.bage,
        like:user.like,
        title:user.title,
        desc:user.desc,
        price:user.price,
        images:user.images,
        variants:user.variants,
        createdAt:user.createdAt
    }))

    return res.status(200).json({
        success:true,
        users,
        pagination: result.pagination
    })

}


const addProduct = asyncHandler(async(req,res)=>{

    const {phonename,categori,bage,like,title,desc,price,variants} = validate(addProductSchema,req.body ?? {})

    const gallery = req.files?.image?.[0]?.filename || ""

    const result = await ProductModel.addProduct(phonename,categori,bage,like,title,desc,price,variants,gallery)


    if (!result.insertedId) {
        throw new AppError("Faild to add product",500,"ADDPRODUCT_FAILED")
    }


    return res.status(201).json({
        success:true,
        message:"Product add"
    })
})

const updateProduct = asyncHandler(async(req,res)=>{
    const {id} = req.params

    const body = {...req.body}

    try {
    if (typeof body.variants === "string") {
        body.variants = JSON.parse(body.variants)
    }
} catch {
    throw new AppError("Invalid variants JSON", 400, "INVALID_VARIANTS")
}

    const {phonename,categori,bage,like,title,desc,variants,price} = validate(updateProductSchema,body)

    const gallery = req.files?.image?.[0]?.filename

    const oldProduct = await ProductModel.getById(id)

    const data = { phonename,categori,bage,like,title,desc,variants,price}

    if (gallery) {
        data.images = gallery
    }


    await ProductModel.updateProduct(id,data)

     if (gallery && oldProduct?.images) {
        const oldImagePath = path.join(
            process.cwd(),
            "public/products/images",
            oldProduct.images
        )

        await fs.unlink(oldImagePath).catch(()=>{})
    }

    const user = await ProductModel.getById(id)

    return res.status(200).json({
        success:true,
        message:"Product update is successfully",
        user
    })
})


const deleteProduct = asyncHandler(async(req,res)=>{
    const {id} = req.params

    await ProductModel.deleteProduct(id)

    return res.status(200).json({
        success:true,
        message:"Delete product is successfully"
    })
})


// افزایش موجودی محصول از طریق API
const increaseStock = asyncHandler(async(req,res)=>{
    const { id } = req.params
    const { sku,quantity } = req.body

    if (!Number.isInteger(quantity) || quantity <= 0) {
        throw new AppError("Invalid quantity",400,"INVALID_QUANTITY")
    }

    const result = await ProductModel.increaseStock(id,sku,quantity)

    if (result.matchedCount === 0) {
        throw new AppError("Product not found",404,"PRODUCT_NOT_FOUND")
    }

    return res.status(200).json({
        success:true,
        message:"Stock increased successfully"
    })
})

// کاهش موجودی محصول از طریق API
const decreaseStock = asyncHandler(async(req,res)=>{
    const { id } = req.params
    const { sku,quantity } = req.body

    if (!Number.isInteger(quantity) || quantity <= 0) {
        throw new AppError("Invalid quantity",400,"INVALID_QUANTITY")
    }

    const result = await ProductModel.decreaseStock(id,sku,quantity)

    if (result.matchedCount === 0) {
        throw new AppError("Product not found or insufficient stock",400,"INSUFFICIENT_STOCK")
    }

    return res.status(200).json({
        success:true,
        message:"Stock decreased successfully"
    })
})

// نمایش موجودی محصول از طریق API
const getStock = asyncHandler(async(req,res)=>{
    const { id } = req.params
    const {sku} = req.query

    const stock = await ProductModel.getStock(id,sku)

    return res.status(200).json({
        success:true,
        stock
    })
})

module.exports = {
    getAllProducts,addProduct,updateProduct,deleteProduct,increaseStock,decreaseStock,getStock
}