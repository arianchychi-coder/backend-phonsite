const AppError = require("../errors/error")


const errorMiddleware = (err,req,res,next)=>{

    if (req.headersSent) {
        return next(err)
    }

    console.error("Request Error: ",err)


    // MongoDB Duplicate Key
    if (req.code === 11000) {
        
        const duplicatedField = Object.keys(err.keyPattern || {})[0]

        const messages={
            name:"This username is already registered",
            phone:"This phonnumber is already registered"
        }

        return res.status(409).json({
            success:false,
            code:"DUPLICATE_FIELD",
            message:messages[duplicatedField] || "Duplicate value"
        })

    }


    const isOperational = err instanceof AppError

    const statusCode = isOperational ? err.statusCode:500


    const response = {
        success:false,
        code:isOperational ? err.code:"INTERNAL_ERROR",
        message:isOperational ? err.message:"Internal Server Error"
    }


    if (process.env.NODE_ENV === "development") {
        response.stack = err.stack
    }


    return res.status(statusCode).json(response)
}
module.exports = errorMiddleware