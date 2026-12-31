const multer = require("multer")
const path = require("path")
const fs = require("fs")

const uploadDir = "public/products/images"

if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, {recursive:true})
}

const storage = multer.diskStorage({
    destination:(req,file,cb)=>{
        cb(null,uploadDir)
    },


    filename:(req,file,cb)=>{
        const uniqName = Date.now() + "-" + Math.round(Math.random() * 1E9)
        cb(null,uniqName + path.extname(file.originalname))
    }
})

const filterFile = (req,file,cb)=>{
    const allowedImages = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ]

    if (file.fieldname !== "image") {
        return cb(new Error("Invalid file field"))
    }
    
    if (!allowedImages.includes(file.mimetype)) {
        return cb(new Error("Only JPG, PNG and WebP images are allowed"))
    }

    cb(null,true)
}


const upload = multer({
    storage,
    fileFilter: filterFile,

    limits:{fileSize:5 * 1024 * 1024}
})

module.exports = upload