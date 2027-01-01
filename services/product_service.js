const AppError = require("../errors/error")

const compareProducts = (product1, product2) => {

    if (!product1 || !product2) {
        throw new AppError(
            "Two products are required",
            400,
            "INVALID_PRODUCTS"
        )
    }

    return {
        product1: {
            id: product1._id,
            name: product1.phonename,
            variants: product1.variants
        },

        product2: {
            id: product2._id,
            name: product2.phonename,
            variants: product2.variants
        }
    }
}

module.exports = {
    compareProducts
}