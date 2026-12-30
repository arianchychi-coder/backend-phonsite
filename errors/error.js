class AppError extends Error {
    constructor(messgae, statusCode= 500,code="INTERNAL_ERROR",options={}) {
        super(messgae,options)

        this.name = "AppError"
        this.statusCode = statusCode
        this.code = code
        this.isOperational = true


        Error.captureStackTrace?.(this,this.constructor)
    }
}


module.exports = AppError