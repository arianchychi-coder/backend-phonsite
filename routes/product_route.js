const express = require("express")
const productController = require("../controllers/product_controller")
const authMiddleware = require("../middlewares/auth_middleware")
const checkCurrentRole = require("../middlewares/check_current_role")
const productMiddleware = require("../middlewares/products_middleware")
const router = express.Router()

router.get("/allproducts",authMiddleware,productController.getAllProducts)
router.post("/addproducts",authMiddleware,checkCurrentRole("admin"),productMiddleware.fields([{name:"image",maxCount:1}]),productController.addProduct)
router.put("/updateproducts/:id",authMiddleware,checkCurrentRole("admin"),productMiddleware.fields([{name:"image",maxCount:1}]),productController.updateProduct)
router.delete("/deleteproducts/:id",authMiddleware,checkCurrentRole("admin"),productController.deleteProduct)
router.patch("/increase-stock/:id",authMiddleware,checkCurrentRole('admin'),productController.increaseStock)
router.patch("/decrease-stock/:id",authMiddleware,checkCurrentRole('admin'),productController.decreaseStock)
router.get("/stock/:id",authMiddleware,checkCurrentRole("admin"),productController.getStock)
router.get("/compare",authMiddleware,productController.compareProducts)

module.exports = router