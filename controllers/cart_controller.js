const { ObjectId } = require("mongodb")
const AppError = require("../errors/error")
const CartModel = require("../models/cart_model")
const ProductModel = require("../models/product_model")
const asyncHandler = require("../utils/async_Handler")


const getCart = asyncHandler(async(req,res)=>{
    const userid = req.user.sub

    const cart = await CartModel.getByUserId(userid)

    return res.status(200).json({
        success:true,
        cart: cart ?? {items:[]}
    })
})


const addToCart = asyncHandler(async(req,res)=>{
    const userid = req.user.sub

    const {productId,sku,quantity } = req.body

    if (!Number.isInteger(quantity) || quantity <= 0) {
        throw new AppError("Invalid quantity",400,"INVALID_QUANTITY")
    }

    const product = await ProductModel.getById(productId)

    if (!product) {
        throw new AppError("Product not found",404,"PRODUCT_NOT_FOUND")
    }

    const variant = product.variants?.find(item => item.sku === sku)

    if (!variant) {
        throw new AppError("Variant not found",404,"VARIANT_NOT_FOUND")
    }

    if (variant.stock < quantity) {
        throw new AppError("Insufficient stock",400,"INSUFFICIENT_STOCK")
    }

    await CartModel.addToCart(userid,productId,sku,quantity)

    return res.status(200).json({
        success:true,
        message:"Product add to cart"
    })
})


const removeFromCart = asyncHandler(async(req,res)=>{
    
    const userid = req.user.sub
    const {productId,sku} = req.body

    if (!ObjectId.isValid(productId)) {
        throw new AppError("Invalid product ID",400,"INVALID_PRODUCT_ID")
    }

    await CartModel.removeFromCart(userid,productId,sku)

    return res.status(200).json({
        success:true,
        message:"Product remove from cart"
    })
})


const updateQuantity = asyncHandler(async(req,res)=>{

    const userid = req.user.sub

    const {productId,sku,quantity} = req.body

    if (!ObjectId.isValid(productId)) {
        throw new AppError("Invalid product ID",400,"INVALID_PRODUCT_ID")
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
        throw new AppError("Invalid quantity",400,"INVALID_QUANTITY")
    }


    const product = await ProductModel.getById(productId)
    const variant = product.variants?.find(item => item.sku === sku)

    if (!variant) {
        throw new AppError("Variant not found",404,"VARIANT_NOT_FOUND")
    }


    if (variant.stock < quantity) {
        throw new AppError("Insufficient stock",400,"INSUFFICIENT_STOCK")
    }


    const result = await CartModel.updateQuantity(userid,productId,sku,quantity)


    if (result.matchedCount === 0) {
        throw new AppError("Cart item not found",404,"CART_ITEM_NOT_FOUND")
    }


    return res.status(200).json({
        success:true,
        message:"Cart quantity updated"
    })
})


const clearCart = asyncHandler(async(req,res)=>{

    const userid = req.user.sub

    await CartModel.clearCart(userid)

    return res.status(200).json({
        success:true,
        message:"Cart clear successfully"
    })

})

module.exports = {
    getCart,addToCart,removeFromCart,updateQuantity,clearCart
}