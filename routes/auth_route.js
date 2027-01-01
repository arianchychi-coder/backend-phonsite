const express = require("express")
const authController = require("../controllers/auth_controller")
const authMiddleware = require("../middlewares/auth_middleware")
const checkCurrentRole = require("../middlewares/check_current_role")
const router = express.Router()

router.get("/me",authMiddleware,authController.getMe)
router.patch("/me",authMiddleware,authController.updateMe)
router.get("/users",authMiddleware,checkCurrentRole("admin"),authController.getAll)
router.post("/register",authController.register)
router.post("/login",authController.login)
router.post("/refresh",authController.refresh)
router.post("/logout",authController.logout)
router.post("/forgot-password",authController.forgotPassword);
router.post("/reset-password", authController.resetPassword);
router.patch("/change-password",authMiddleware,authController.changePassword)

module.exports = router 