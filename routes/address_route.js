const express = require("express")
const addressController = require("../controllers/address_controller")
const authMiddleware = require("../middlewares/auth_middleware")
const router = express.Router()

router.get("/allAdress",authMiddleware,addressController.getAddress)
router.post("/addAdress",authMiddleware,addressController.addAddress)
router.put("/editAdress/:addressId",authMiddleware,addressController.updateAddress)
router.delete("/deleteAdress/:addressId",authMiddleware,addressController.deleteAddress)

module.exports = router