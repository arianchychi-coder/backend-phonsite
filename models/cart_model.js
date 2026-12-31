const { ObjectId } = require("mongodb")
const connectMongo = require("../config/databse_config")
const AppError = require("../errors/error")

class CartModel {
   
    getConnection = async()=>{
        const db = await connectMongo()
        return db.collection("carts")
    }

    getByUserId = async(userid)=>{
        if (!ObjectId.isValid(userid)) {
            throw new AppError("Invalid user ID:",400,"INVALID_USER_ID")
        }

        const collection = await this.getConnection()

        return collection.findOne({
            userid: new ObjectId(userid)
        })
    }

addToCart = async(userid,productId,sku,quantity)=>{
    const collection = await this.getConnection()

    const existingCart = await collection.findOne({
        userid: new ObjectId(userid),
        items: {
            $elemMatch: {
                productId: new ObjectId(productId),
                sku
            }
        }
    })

    if (existingCart) {
        return collection.updateOne(
            {
                userid: new ObjectId(userid),
                "items.productId": new ObjectId(productId),
                "items.sku": sku
            },
            {
                $inc: {
                    "items.$.quantity": quantity
                },
                $set: {
                    updatedAt: new Date()
                }
            }
        )
    }

    return collection.updateOne(
        { userid: new ObjectId(userid) },
        {
            $setOnInsert: {
                userid: new ObjectId(userid),
                createdAt: new Date()
            },
            $set: {
                updatedAt: new Date()
            },
            $push: {
                items: {
                    productId: new ObjectId(productId),
                    sku,
                    quantity
                }
            }
        },
        { upsert: true }
    )
}

    removeFromCart = async(userid,productId,sku)=>{
        const collection = await this.getConnection()


        return collection.updateOne(
            {userid:new ObjectId(userid)},
            {
                $pull:{
                    items:{
                        productId:new ObjectId(productId),
                        sku
                    }
                },
                $set: {updatedAt:new Date()}
            }
        )
    }


    updateQuantity = async(userid,productId,sku,quantity)=>{
        const collection = await this.getConnection()

        return collection.updateOne(
            {
                userid:new ObjectId(userid),
                items:{
                    $elemMatch:{
                        productId:new ObjectId(productId),
                        sku
                    }
                }
            },
            {
                $set:{
                    "items.$.quantity": quantity,
                    updatedAt:new Date()
                }
            }
        )
    }

    clearCart = async(userid)=>{
        const collection = await this.getConnection()

        return collection.updateOne(
            {userid:new ObjectId(userid)},
            {
                $set:{
                    items:[],
                    updatedAt:new Date()
                }
            }
        )
    }
}

module.exports = new CartModel()