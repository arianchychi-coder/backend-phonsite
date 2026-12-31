require("dotenv").config()

const {MongoClient} = require("mongodb")

const uri = process.env.MONGODB_URI_SITE
const dbName = process.env.DB_NAME


if (!uri || !dbName) {
    throw new Error("MongoDB configuration is missing")
}

const client = new MongoClient(uri,{
    maxPoolSize: 50,
    minPoolSize: 5,
    maxIdleTimeMS: 60000,
    serverSelectionTimeoutMS: 5000,
    retryWrites: true
})


let db = null
let connectionPromise = null


async function connectMongo() {

    if (db) {
        return db
    }
    
    if (!connectionPromise) {
        
        connectionPromise = (async()=>{
            try {

                   await client.connect()

                   db = client.db(dbName)

                   await db.command({ping:1})

                   return db

                   console.log("Connect to Mongo")
    
                } catch (error) {
                    connectionPromise = null
                    throw error
                }
        })();

    }

    return connectionPromise
    
}

module.exports = connectMongo
