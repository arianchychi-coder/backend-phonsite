const { ObjectId } = require("mongodb")
const connectMongo = require("../config/databse_config")
const AppError = require("../errors/error")


class ProductModel {

    getCollection = async()=>{

            const db = await connectMongo()

            return db.collection("products")
    }


    validateObjsctId = async(id)=>{
        return typeof id === "string" && ObjectId.isValid(id)
    }


    getAllProducts = async(options={})=>{

        const collection = await this.getCollection()

        const page = Math.max(1,Number(options.page) || 1)

        const limit = Math.min(100,Math.max(1,Number(options.limit) || 20))

        const skip = (page - 1) * limit

        const [users,total] = await Promise.all([
            collection.find({},{projection:{password:0}}).skip(skip).limit(limit).toArray(),
            collection.countDocuments({})
        ])

        return {
            users,
            pagination:{
                page,limit,total,totalPages:Math.ceil(total / limit)
            }
        }

    }


    getById = async(id)=>{
        if (!(await this.validateObjsctId(id))) {
            throw new AppError("Invalid user ID",400,"INVALID_USER_ID")
        }


        const collection = await this.getCollection()

        return collection.findOne({
            _id:new ObjectId(id)
        })

    }

    getByPhoneName = async(phonename)=>{
        const collection = await this.getCollection()

        return collection.findOne({phonename})
    }

    getByCategori = async(categori)=>{
        const collection = await this.getCollection()

        return collection.findOne({categori})
    }


    getByBage = async(bage)=>{
        const collection = await this.getCollection()

        return collection.findOne({bage})
    }

    getByLike = async(like)=>{
        const collection = await this.getCollection()

        return collection.findOne({like})
    }

    getByTitle = async(title)=>{
        const collection = await this.getCollection()

        return collection.findOne({title})
    }

    getByDesc = async(desc)=>{
        const collection = await this.getCollection()

        return collection.findOne({desc})
    }

    getByColor = async(color)=>{
        const collection = await this.getCollection()

        return collection.findOne({color})
    }

    getByColorStatus = async(colorstatus)=>{
        const collection = await this.getCollection()

        return collection.findOne({colorstatus})
    }
    
    getByPrice = async(price)=>{
        const collection = await this.getCollection()

        return collection.findOne({price})
    }

    getByImages = async(images)=>{
        const collection = await this.getCollection()

        return collection.findOne({images})
    }


    getBySorage = async(storage)=>{
        const collection = await this.getCollection()

        return collection.findOne({storage})
    }


    getByRam = async(ram)=>{
        const collection = await this.getCollection()

        return collection.findOne({ram})
    }


    getByProcessor = async(processor)=>{
        const collection = await this.getCollection()

        return collection.findOne({processor})
    }


    getByBattery = async(battery)=>{
        const collection = await this.getCollection()

        return collection.findOne({battery})
    }

    getByScreenSize = async(screenSize)=>{
        const collection = await this.getCollection()

        return collection.findOne({screenSize})
    }


    getBySku = async(sku)=>{
        const collection = await this.getCollection()

        return collection.findOne({sku})
    }



    addProduct = async(phonename,categori,bage,like,title,desc,price,variants,images)=>{
        const collection = await this.getCollection()

        const now = new Date()

        return collection.insertOne({phonename,categori,bage,like,title,desc,price,variants,images,createdAt:now,updatedAt:now})
    }

    updateProduct = async(id,data)=>{
        if (!(await this.validateObjsctId(id))) {
            throw new AppError("Invalid user ID", 400, "INVALID_USER_ID");
        }

        const collection = await this.getCollection()

        return collection.updateOne(
            {_id:new ObjectId(id)},
            {$set:{...data,updatedAt:new Date()}}
        )
    }

    deleteProduct = async(id)=>{
         if (!(await this.validateObjsctId(id))) {
            throw new AppError("Invalid user ID", 400, "INVALID_USER_ID");
        }

        const collection = await this.getCollection()

        return collection.deleteOne({_id:new ObjectId(id)})
    }

    // افزایش موجودی محصول

    increaseStock = async(id, sku, quantity)=>{
    if (!(await this.validateObjsctId(id))) {
        throw new AppError("Invalid product ID", 400, "INVALID_PRODUCT_ID")
    }

    const collection = await this.getCollection()

    return collection.updateOne(
        {
            _id: new ObjectId(id),
            "variants.sku": sku
        },
        {
            $inc: { "variants.$.stock": quantity },
            $set: { updatedAt: new Date() }
        }
    )
}


// کاهش موجودی محصول با جلوگیری از منفی‌شدن موجودی
decreaseStock = async(id, sku, quantity)=>{
    if (!(await this.validateObjsctId(id))) {
        throw new AppError("Invalid product ID", 400, "INVALID_PRODUCT_ID")
    }

    const collection = await this.getCollection()

    return collection.updateOne(
        {
            _id: new ObjectId(id),
            variants: {
                $elemMatch: {
                    sku,
                    stock: { $gte: quantity }
                }
            }
        },
        {
            $inc: { "variants.$.stock": -quantity },
            $set: { updatedAt: new Date() }
        }
    )
}

// دریافت تعداد موجودی محصول
getStock = async(id, sku)=>{
    if (!(await this.validateObjsctId(id))) {
        throw new AppError("Invalid product ID", 400, "INVALID_PRODUCT_ID")
    }

    const collection = await this.getCollection()

    const product = await collection.findOne(
        { _id: new ObjectId(id), "variants.sku": sku },
        { projection: { variants: { $elemMatch: { sku } } } }
    )

    if (!product) {
        throw new AppError("Product or variant not found", 404, "PRODUCT_NOT_FOUND")
    }

    return product.variants[0].stock ?? 0
}

}

module.exports = new ProductModel()