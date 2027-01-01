const AppError = require("../errors/error")
const AddressModel = require("../models/address_model")
const asyncHandler = require("../utils/async_Handler")


const Joi = require("joi")


const addAddressSchrma = Joi.object({
    title:Joi.string().trim().min(3).lowercase().required(),
    city:Joi.string().required(),
    postcode:Joi.string().trim().min(3).max(10).required(),
    fullAddress:Joi.string().trim().min(3).lowercase().required(),
    isDefault:Joi.boolean().required(),
})

const updateAddressSchrma = Joi.object({
    title:Joi.string().trim().min(3).lowercase().required(),
    city:Joi.string().required(),
    postcode:Joi.string().trim().min(3).max(10).required(),
    fullAddress:Joi.string().trim().min(3).lowercase().required(),
    isDefault:Joi.boolean().required(),
})

const validate = (schema,data)=>{
    const {error,value} = schema.validate(data,{
         abortEarly:false,
         stripUnknown:true
    })

    if (error) {
        throw new AppError(
            "Validation failed",
            400,
            "VALIDATION_ERROR"
        );
    }

    return value
}

const getAddress = async(req,res)=>{
    const page = Number(req.query.page) || 1
    const limit = Number(req.query.limit)

    const result = await AddressModel.getAddress(req.user.sub, {page,limit})

    const addresses  = result.users.map(user=>({
        addressId: user._id,
        title:user.title,
        city:user.city,
        postcode:user.postcode,
        fullAddress:user.fullAddress,
        isDefault:user.isDefault,
        isInitial:Boolean(user.isInitial),
        createdAt:user.createdAt
    }))

    return res.status(200).json({
        success:true,
        addresses,
        pagination:result.pagination
    })
}


const addAddress = asyncHandler(async(req,res)=>{

    const userId = req.user.sub

    const data = validate(addAddressSchrma,req.body)

    const result = await AddressModel.addAddress(userId,data.title,data.city,data.postcode,data.fullAddress,data.isDefault)

    if (!result.insertedId) {
        throw new AppError("Faild to Add address for user",500,"ADDADRESS_FAILED")
    }

    const user = await AddressModel.getById(result.insertedId.toString())

    if (!user) {
        throw new AppError("Adress creation failed",500,"ADDRESS_CREATION_FAILED")
    }

   return res.status(201).json({
    success: true,
    message: "Address added successfully",
    addressId: result.insertedId.toString()
})
})


const updateAddress = asyncHandler(async(req, res) => {
    const addressId = req.params.addressId;
    const userId = req.user.sub;

    const data = validate(updateAddressSchrma, req.body);

    const result = await AddressModel.updateAddress(addressId, userId, data);

    if (result.matchedCount === 0) {
        throw new AppError("Address not found", 404, "ADDRESS_NOT_FOUND");
    }

    return res.status(200).json({
        success: true,
        message: "Address updated successfully"
    });
});


const deleteAddress = asyncHandler(async(req, res) => {
    const addressId = req.params.addressId;
    const userId = req.user.sub;

    const result = await AddressModel.deleteAddress(addressId, userId);

    if (result.deletedCount === 0) {
        throw new AppError("Address not found", 404, "ADDRESS_NOT_FOUND");
    }

    return res.status(200).json({
        success: true,
        message: "Address deleted successfully"
    });
});

module.exports = {
    getAddress,addAddress,updateAddress,deleteAddress
}