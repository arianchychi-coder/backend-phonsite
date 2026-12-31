
require("dotenv").config()

const express = require("express")
const helmet = require("helmet")
const cors = require("cors")
const cookieParser = require("cookie-parser")

const app = express()

const authRouter = require("./routes/auth_route")
const productRouter = require("./routes/product_route")
const cartRouter = require("./routes/cart_routes")
const errorMiddleware = require("./middlewares/error_middleware")
const connectMongo = require("./config/databse_config")
//const AuthModel = require("./models/auth_model")

// General middleware
app.use(cookieParser())
app.use(helmet({ contentSecurityPolicy: false }))
app.use(express.json({ limit: "1mb" }))
app.use(cors())
app.use(express.urlencoded({ extended: true, limit: "1mb" }))
app.use(express.static("public"))

// Health check - بدون نیاز به اتصال دیتابیس
app.get("/healthz", (req, res) => {
    res.json({ status: "ok" })
})

// MongoDB connection
app.use(async (req, res, next) => {
    try {
        await connectMongo()
        next()
    } catch (error) {
        next(error)
    }
})

// Routes
app.use("/", authRouter)
app.use("/", productRouter)
app.use("/api/cart", cartRouter)

// Error handler - must be last
app.use(errorMiddleware)

// Local development server
const PORT = process.env.APP_PORT || 3000

async function startServer() {
    try {
        await connectMongo()
        await AuthModel.createIndexes()

        app.listen(PORT, () => {
            console.log(`Server listening on port ${PORT}`)
        })
    } catch (error) {
        console.error("Server startup failed:", error.message)
        process.exit(1)
    }
}

// Export Express app for Vercel
module.exports = app

if (require.main === module) {
    startServer()
}
