const AppError = require("../errors/error");
const token_service = require("../services/token_service");
const asyncHandler = require("../utils/async_Handler");


const authMiddleware = asyncHandler(async(req,res,next)=>{

    const authorization = req.headers.authorization

    if (!authorization || !authorization.startsWith("Bearer ")) {
        throw new AppError("Authentication required",401,"UNAUTHORIZED")
    }


    const token = authorization.slice(7).trim()

    if (!token) {
        throw new AppError("Authentication required",401,"UNAUTHORIZED")
    }


    try {
        
        const decoded = token_service.verifyAccessToken(token)

        req.user ={
            sub:decoded.sub
        }

        next()

    } catch (error) {
        
        if (error.message === "JWT_SECRET is not configured") {
            throw error
        }


          throw new AppError(
            "Invalid or expired access token",
            401,
            "INVALID_ACCESS_TOKEN"
        );

    }

})


module.exports = authMiddleware