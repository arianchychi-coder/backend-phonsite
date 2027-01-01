const { ObjectId } = require("mongodb")
const connectMongo = require("../config/databse_config")
const AppError = require("../errors/error")


class AuthModel {
    
    getCollection = async()=>{

        const db = await connectMongo()

        return db.collection("auth")

    }

    validateObjsctId = async(id)=>{
        return typeof id === "string" ? ObjectId.isValid(id) : id instanceof ObjectId
    }

    toObjectId = (id)=>{
        return id instanceof ObjectId ? id : new ObjectId(id)
    }


    getAll = async(options={})=>{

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


    getById=async(id)=>{
        if (!(await this.validateObjsctId(id))) {
            throw new AppError("Invalid user ID",400,"INVALID_USER_ID")
        }

        const collection = await this.getCollection()

        return collection.findOne(
            {_id:new ObjectId(id)}
        )
    }

    getByName = async(name)=>{
        
        const collection = await this.getCollection()

        return collection.findOne({name})

    }

    getByLname = async(lname)=>{
        
        const collection = await this.getCollection()

        return collection.findOne({lname})

    }

    getByPhone = async(phone)=>{
        
        const collection = await this.getCollection()

        return collection.findOne({phone})

    }

    getByAdresses = async(adress)=>{
        
        const collection = await this.getCollection()

        return collection.findOne({adress})

    }

    getByCity = async(city)=>{
        
        const collection = await this.getCollection()

        return collection.findOne({city})

    }


    getByPostCode = async(postcode)=>{
        
        const collection = await this.getCollection()

        return collection.findOne({postcode})

    }


    getByBirthday = async(birthday)=>{
        
        const collection = await this.getCollection()

        return collection.findOne({birthday})

    }



    addInfo = async(name,lname,phone,adress,city,postcode,birthday,password)=>{
        const collection = await this.getCollection()

        const now = new Date()

        return collection.insertOne({name,lname,phone,adress,city,postcode,birthday,password,role:"user",createdAt:now,updatedAt:now})
    }


    createIndexes = async()=>{
        const collection = await this.getCollection()

        return collection.createIndexes([
            {
                key:{phone:1},
                unique:true,
                name:"unique_phone"
            },
            {
                key:{name:1},
                unique:true,
                name:"unique_name"
            }
        ])
    }


    update = async (id, data) => {
  if (!(await this.validateObjsctId(id))) {
    throw new AppError("Invalid user ID", 400, "INVALID_USER_ID");
  }

  const collection = await this.getCollection();

  return collection.updateOne(
    { _id: this.toObjectId(id) },
    { $set: { ...data, updatedAt: new Date() } }
  );
};

delete = async (id) => {
  if (!(await this.validateObjsctId(id))) {
    throw new AppError("Invalid user ID", 400, "INVALID_USER_ID");
  }

  const collection = await this.getCollection();

  return collection.deleteOne({ _id: this.toObjectId(id) });
};


}

module.exports = new AuthModel()