const AppError = require("../errors/error");
const auth_model = require("../models/auth_model");
const asyncHandler = require("../utils/async_Handler")


const checkCurrentRole = (...allowedRoles)=>{
    return asyncHandler(async(req,res,next)=>{

        if (!req.user || !req.user.sub) {
            throw new AppError(
                "Authentication required",
                401,
                "UNAUTHORIZED"
            );
        }


        const user = await auth_model.getById(req.user.sub)


        if (!user) {
             throw new AppError(
                "User not found",
                401,
                "USER_NOT_FOUND"
            );
        }


        if (!allowedRoles.includes(user.role)) {
throw new AppError(
                "Access denied",
                403,
                "FORBIDDEN"
            );
        }


        req.user.role = user.role

        next()

    })
}

module.exports = checkCurrentRole