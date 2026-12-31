const express = require("express")
const authMiddleware = require("../middlewares/auth_middleware")
const cartController = require("../controllers/cart_controller")
const router = express.Router()

router.get("/",authMiddleware,cartController.getCart)
router.post("/add",authMiddleware,cartController.addToCart)
router.delete("/remove",authMiddleware,cartController.removeFromCart)
router.patch("/update",authMiddleware,cartController.updateQuantity)
router.delete("/clear",authMiddleware,cartController.clearCart)

module.exports = router