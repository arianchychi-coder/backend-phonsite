const { ObjectId } = require("mongodb")
const connectMongo = require("../config/databse_config")
const AppError = require("../errors/error")


class AddressModel {
    
    getConnection = async()=>{
        const db = await connectMongo()
        return db.collection("address")
    }

    validateObjsctId = (id)=>{
        return typeof id === "string" && ObjectId.isValid(id)
    }


    getAddress = async(userId, options = {}) => {
    if (!this.validateObjsctId(userId)) {
        throw new AppError("Invalid user ID", 400, "INVALID_USER_ID");
    }

    const collection = await this.getConnection();
    const page = Math.max(1, Number(options.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(options.limit) || 20));
    const skip = (page - 1) * limit;

    const filter = { userId: new ObjectId(userId) };

    const [users, total] = await Promise.all([
        collection.find(filter).sort({ createdAt: 1, _id: 1 }).skip(skip).limit(limit).toArray(),
        collection.countDocuments(filter)
    ]);

    return {
        users,
        pagination: {
            page,
            total,
            limit,
            totalPage: Math.ceil(total / limit)
        }
    };
}

    getById = async(userId)=>{
        if (!(await this.validateObjsctId(userId))) {
            throw new AppError("Invalid user ID",400,"INVALID_USER_ID")
        }

        const collection = await this.getConnection()

        return collection.findOne(
            {_id:new ObjectId(userId)}
        )
    }


    getByTitle = async(title)=>{
        const collection = await this.getConnection()
        return collection.findOne({title})
    }


    getByCity = async(city)=>{
        const collection = await this.getConnection()
        return collection.findOne({city})
    }


    getByPostCode = async(postcode)=>{
        const collection = await this.getConnection()
        return collection.findOne({postcode})
    }


    getByFullAddress = async(fullAddress)=>{
        const collection = await this.getConnection()
        return collection.findOne({fullAddress})
    }


    getByIsDefault = async(isDefault)=>{
        const collection = await this.getConnection()
        return collection.findOne({isDefault})
    }

    addAddress = async(userId,title,city,postcode,fullAddress,isDefault,isInitial = false)=>{
        const collection = await this.getConnection()

        const now = new Date()

        if (isDefault) {
    await collection.updateMany(
        { userId: new ObjectId(userId) },
        { $set: { isDefault: false } }
    );
}

        return collection.insertOne({userId:new ObjectId(userId),title,city,postcode,fullAddress,isDefault,isInitial:Boolean(isInitial),createdAt:now,updatedAt:now})
    }


    updateAddress = async(addressId, userId, data) => {
    if (!this.validateObjsctId(addressId) || !this.validateObjsctId(userId)) {
        throw new AppError("Invalid ID", 400, "INVALID_ID");
    }

    const collection = await this.getConnection();

    if (data.isDefault) {
    await collection.updateMany(
        {
            userId: new ObjectId(userId),
            _id: { $ne: new ObjectId(addressId) }
        },
        { $set: { isDefault: false } }
    );
}

    return collection.updateOne(
        {
            _id: new ObjectId(addressId),
            userId: new ObjectId(userId)
        },
        {
            $set: { ...data, updatedAt: new Date() }
        }
    );
}


    deleteAddress = async(addressId, userId) => {
    if (!this.validateObjsctId(addressId) || !this.validateObjsctId(userId)) {
        throw new AppError("Invalid ID", 400, "INVALID_ID");
    }

    const collection = await this.getConnection();
    const userObjectId = new ObjectId(userId);
    const addressObjectId = new ObjectId(addressId);

    const targetAddress = await collection.findOne({
        _id: addressObjectId,
        userId: userObjectId
    });

    if (!targetAddress) {
        return { deletedCount: 0 };
    }

    if (targetAddress.isInitial) {
        throw new AppError("The initial address cannot be deleted", 403, "INITIAL_ADDRESS_LOCKED");
    }

    const result = await collection.deleteOne({
        _id: addressObjectId,
        userId: userObjectId
    });

    if (result.deletedCount > 0) {
        const remainingDefault = await collection.findOne({
            userId: userObjectId,
            isDefault: true
        });

        if (!remainingDefault) {
            const nextAddress = await collection.findOne(
                { userId: userObjectId },
                { sort: { createdAt: 1, _id: 1 } }
            );

            if (nextAddress) {
                await collection.updateOne(
                    { _id: nextAddress._id },
                    { $set: { isDefault: true, updatedAt: new Date() } }
                );
            }
        }
    }

    return result;
}
}

module.exports = new AddressModel()