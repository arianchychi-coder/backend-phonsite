const AppError = require("../errors/error")
const AuthModel = require("../models/auth_model")
const AddressModel = require("../models/address_model")
const token_service = require("../services/token_service")
const asyncHandler = require("../utils/async_Handler")
const SessionModel = require("../models/session_model");
const PasswordResetModel = require("../models/password_reset_model");


const bcrypt = require("bcrypt")
const crypto = require("crypto");
const Joi = require("joi")
const BCRYPT_ROUNDS = 12


const registerSchema = Joi.object({
    name:Joi.string().trim().min(3).max(100).lowercase().required(),
    lname:Joi.string().trim().min(3).max(100).lowercase().required(),
    phone: Joi.string().pattern(/^[0-9]{10,15}$/).required(),
    adress:Joi.string().required(),
    city:Joi.string().required(),
    postcode:Joi.string().required(),
    birthday:Joi.string().allow("").optional(),
    password:Joi.string().min(8).max(100).required(),
    confirmPassword:Joi.string().valid(Joi.ref("password")).required()
})


const loginSchema = Joi.object({
    identifier:Joi.string().trim().required(),
    password:Joi.string().max(100).required(),
})


const updateSchema = Joi.object({
    name:Joi.string().trim().min(3).max(100).lowercase().required(),
    lname:Joi.string().trim().min(3).max(100).lowercase().required(),
    phone: Joi.string().pattern(/^[0-9]{10,15}$/).required(),
    adress:Joi.string().required(),
    city:Joi.string().required(),
    postcode:Joi.string().required(),
    birthday:Joi.string().allow("").optional(),
    password:Joi.string().min(8).max(100).required(),
    confirmPassword:Joi.string().valid(Joi.ref("password"))
})

const profileUpdateSchema = Joi.object({
    name:Joi.string().trim().min(3).max(100).lowercase().required(),
    lname:Joi.string().trim().min(3).max(100).lowercase().required(),
    phone: Joi.string().pattern(/^[0-9]{10,15}$/).required(),
    birthday:Joi.string().allow("").optional()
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


const refreshCookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth"
};


const getAll = asyncHandler(async(req,res)=>{

    const page = Number(req.query.page) || 1
    const limit = Number(req.query.limit)


    const result = await AuthModel.getAll({page,limit})

    const users = result.users.map(user=>({
        id:user._id.toString(),
        name:user.name,
        lname:user.lname,
        phone:user.phone,
        adress:user.adress,
        city:user.city,
        postcode:user.postcode,
        birthday:user.birthday,
        role:user.role,
        createdAt:user.createdAt
    }))

    return res.status(200).json({
        success:true,
        users,
        pagination: result.pagination
    })

})



const register = asyncHandler(async(req,res)=>{

    const {name,lname,phone,adress,city,postcode,birthday,password} = validate(registerSchema, req.body ?? {})


    const exitPhone = await AuthModel.getByPhone(phone)

    if (exitPhone) {
        throw new AppError("This phone is already registered",409,"PHONE_ALREADY_EXISTS")
    }

    const hashPassword = await bcrypt.hash(password,BCRYPT_ROUNDS)

    const result = await AuthModel.addInfo(name,lname,phone,adress,city,postcode,birthday,hashPassword)


    if (!result.insertedId) {
        throw new AppError("Faild to register user",500,"REGISTRATION_FAILED")
    }

    const user = await AuthModel.getById(result.insertedId.toString())


    if (!user) {
        throw new AppError("User creation failed",500,"USER_CREATION_FAILED")
    }

    try {
        const addressResult = await AddressModel.addAddress(
            result.insertedId.toString(),
            "خانه",
            city,
            postcode,
            adress,
            true,
            true
        )

        if (!addressResult?.insertedId) {
            throw new AppError("Failed to create initial address",500,"ADDRESS_CREATION_FAILED")
        }
    } catch (error) {
        try {
            await AuthModel.delete(result.insertedId.toString())
        } catch {
            // Ignore rollback failures and surface the original address error.
        }
        throw error
    }

    return res.status(201).json({
        success:true,
        message:"Register",
    })

})



const login = asyncHandler(async (req, res) => {

    const { identifier, password } = validate(loginSchema, req.body ?? {});

    const normalizedIdentifier = identifier.trim().toLowerCase();

    const user = await AuthModel.getByPhone(normalizedIdentifier);

    if (!user) {
        throw new AppError("Invalid credentials", 401, "INVALID_CREDENTIALS");
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
        throw new AppError("Invalid credentials", 401, "INVALID_CREDENTIALS");
    }

    const accessToken = token_service.createAccessToken(user);

    const refreshToken = token_service.createRefreshToken();

    const tokenHash = token_service.hashRefreshToken(refreshToken);

    const expiresAt = token_service.getRefreshTokenExpiration();

    const absoluteExpiresAt = new Date(
    Date.now() + 30 * 24 * 60 * 60 * 1000
);

await SessionModel.create({
    userId: user._id,
    familyId: crypto.randomBytes(16).toString("hex"),
    tokenHash,
    expiresAt,
    absoluteExpiresAt
});

   res.cookie("refreshToken", refreshToken, {
    ...refreshCookieOptions,
    maxAge: 7 * 24 * 60 * 60 * 1000
});

    return res.status(200).json({
        success: true,
        message: "Login successful",
        accessToken,
        user: {
            id: String(user._id),
            name: user.name,
            role: user.role
        }
    });
});



const formatProfileUser = (user) => ({
    id: user._id.toString(),
    name: user.name ?? "",
    lname: user.lname ?? "",
    phone: user.phone ?? "",
    adress: user.adress ?? "",
    city: user.city ?? "",
    postcode: user.postcode ?? "",
    birthday: user.birthday ?? "",
    role: user.role ?? "user",
    createdAt: user.createdAt ?? null,
    updatedAt: user.updatedAt ?? null
})


const getMe = asyncHandler(async(req,res)=>{

    const user = await AuthModel.getById(req.user.sub)

    if (!user) {
        throw new AppError("User not found",404,"USER_NOT_FOUND")
    }

    return res.status(200).json({
        success:true,
        user:formatProfileUser(user)
    })
})


const updateMe = asyncHandler(async(req,res)=>{

    const {name,lname,phone,birthday} = validate(profileUpdateSchema,req.body ?? {})

    const currentUser = await AuthModel.getById(req.user.sub)

    if (!currentUser) {
        throw new AppError("User not found",404,"USER_NOT_FOUND")
    }

    if (phone !== currentUser.phone) {
        const existingPhone = await AuthModel.getByPhone(phone)

        if (existingPhone && String(existingPhone._id) !== String(currentUser._id)) {
            throw new AppError("This phone is already registered",409,"PHONE_ALREADY_EXISTS")
        }
    }

    await AuthModel.update(currentUser._id, {
        name,
        lname,
        phone,
        birthday: birthday ?? currentUser.birthday ?? ""
    })

    const updatedUser = await AuthModel.getById(currentUser._id)

    if (!updatedUser) {
        throw new AppError("User not found",404,"USER_NOT_FOUND")
    }

    return res.status(200).json({
        success:true,
        message:"Profile updated successfully",
        user:formatProfileUser(updatedUser)
    })
})


const updateUser = asyncHandler(async(req,res)=>{

    const { id } = req.params

    const {name,lname,phone,adress,city,postcode,birthday} = validate(updateSchema,req.body ?? {})

    const data = {
        name,
        lname,
        phone,
        adress,
        city,
        postcode,
        birthday
    }

    const result = await AuthModel.update(id,data)

    const user = await AuthModel.getById(id)

    return res.status(200).json({
        success:true,
        message:"User updated successfully",
        user:{
            id:user._id.toString(),
            name:user.name,
            lname:user.lname,
            phone:user.phone,
            adress:user.adress,
            city:user.city,
            postcode:user.postcode,
            birthday:user.birthday,
            role:user.role,
            updatedAt:user.updatedAt
        }
    })

})


const deleteUser = asyncHandler(async(req,res)=>{

    const { id } = req.params

    await AuthModel.delete(id)

    return res.status(200).json({
        success:true,
        message:"User deleted successfully"
    })

})




const refresh = asyncHandler(async (req, res) => {

    const oldToken = req.cookies?.refreshToken;

    if (!oldToken) {
        throw new AppError(
            "Refresh token required",
            401,
            "REFRESH_TOKEN_REQUIRED"
        );
    }

    const oldHash = token_service.hashRefreshToken(oldToken);

    const session = await SessionModel.getByAnyTokenHash(oldHash);

    if (!session) {
        res.clearCookie("refreshToken", refreshCookieOptions);

        throw new AppError(
            "Invalid refresh token",
            401,
            "INVALID_REFRESH_TOKEN"
        );
    }

    // تشخیص استفاده مجدد از توکن قبلی
    if (session.usedTokenHashes?.includes(oldHash)) {

        await SessionModel.revokeFamily(session.familyId);

        res.clearCookie("refreshToken", refreshCookieOptions);

        throw new AppError(
            "Refresh token reuse detected",
            401,
            "REFRESH_TOKEN_REUSED"
        );
    }

    const now = new Date();

    if (
        session.revokedAt ||
        session.expiresAt <= now ||
        session.absoluteExpiresAt <= now
    ) {
        await SessionModel.revokeFamily(session.familyId);

        res.clearCookie("refreshToken", refreshCookieOptions);

        throw new AppError(
            "Session expired",
            401,
            "SESSION_EXPIRED"
        );
    }

    const user = await AuthModel.getById(
        String(session.userId)
    );

    if (!user) {
        await SessionModel.revokeFamily(session.familyId);

        res.clearCookie("refreshToken", refreshCookieOptions);

        throw new AppError(
            "User not found",
            401,
            "USER_NOT_FOUND"
        );
    }

    const newRefreshToken = token_service.createRefreshToken();

    const newHash = token_service.hashRefreshToken(
        newRefreshToken
    );

    const slidingExpiration = new Date(
        Date.now() + 7 * 24 * 60 * 60 * 1000
    );

    const newExpiresAt = new Date(
        Math.min(
            slidingExpiration.getTime(),
            session.absoluteExpiresAt.getTime()
        )
    );

    const rotated = await SessionModel.rotate(
        oldHash,
        newHash,
        newExpiresAt
    );

    if (!rotated) {

        const latestSession =
            await SessionModel.getByAnyTokenHash(oldHash);

        if (latestSession) {
            await SessionModel.revokeFamily(
                latestSession.familyId
            );
        }

        res.clearCookie("refreshToken", refreshCookieOptions);

        throw new AppError(
            "Refresh token is no longer valid",
            401,
            "REFRESH_TOKEN_REUSED"
        );
    }

    const accessToken = token_service.createAccessToken(user);

    res.cookie(
        "refreshToken",
        newRefreshToken,
        {
            ...refreshCookieOptions,
            maxAge: Math.max(
                0,
                newExpiresAt.getTime() - Date.now()
            )
        }
    );

    return res.status(200).json({
        success: true,
        accessToken
    });
});


const logout = asyncHandler(async (req, res) => {

    const refreshToken = req.cookies?.refreshToken;

    if (refreshToken) {

        const tokenHash =
            token_service.hashRefreshToken(refreshToken);

        const session =
            await SessionModel.getByAnyTokenHash(tokenHash);

        if (session) {
            await SessionModel.revokeFamily(session.familyId);
        }
    }

    res.clearCookie("refreshToken", refreshCookieOptions);

    return res.status(200).json({
        success: true,
        message: "Logged out successfully"
    });
});


const forgotPassword = asyncHandler(async (req, res) => {
  const schema = Joi.object({
    phone: Joi.string().trim().required()
  });

  const { error, value } = schema.validate(req.body);

  if (error) {
    throw new AppError("Invalid phone number", 400, "INVALID_PHONE");
  }

  const user = await AuthModel.getByPhone(value.phone);

  // پاسخ یکسان برای جلوگیری از شناسایی حساب‌های ثبت‌شده
  if (!user) {
    return res.status(200).json({
      success: true,
      message: "If the account exists, reset instructions will be sent."
    });
  }

  await PasswordResetModel.deleteByUserId(user._id);

  const resetToken = crypto.randomBytes(32).toString("hex");

  const tokenHash = crypto
    .createHash("sha256")
    .update(resetToken)
    .digest("hex");

  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

  await PasswordResetModel.create({
    userId: user._id,
    tokenHash,
    expiresAt
  });

  // فقط برای تست محلی؛ هرگز در production فعال نباشد
  if (process.env.NODE_ENV === "development") {
    console.log("Password reset token:", resetToken);
  }

  return res.status(200).json({
    success: true,
    message: "If the account exists, reset instructions will be sent."
  });
});



const resetPassword = asyncHandler(async (req, res) => {
  const schema = Joi.object({
    phone: Joi.string().trim().required(),
    resetToken: Joi.string().length(64).hex().required(),
    password: Joi.string().min(8).max(100).required(),
    confirmPassword: Joi.string()
      .valid(Joi.ref("password"))
      .required()
  });

  const { error, value } = schema.validate(req.body);

  if (error) {
    throw new AppError("Invalid reset data", 400, "INVALID_RESET_DATA");
  }

  const user = await AuthModel.getByPhone(value.phone);

  if (!user) {
    throw new AppError("Invalid or expired reset token", 400, "INVALID_RESET_TOKEN");
  }

  const tokenHash = crypto
    .createHash("sha256")
    .update(value.resetToken)
    .digest("hex");

  const resetRequest = await PasswordResetModel.getByTokenHash(tokenHash);

  if (!resetRequest || String(resetRequest.userId) !== String(user._id)) {
    throw new AppError("Invalid or expired reset token", 400, "INVALID_RESET_TOKEN");
  }

  const consumed = await PasswordResetModel.consume(resetRequest._id);

  if (consumed.modifiedCount !== 1) {
    throw new AppError("Invalid or expired reset token", 400, "INVALID_RESET_TOKEN");
  }

  const hashedPassword = await bcrypt.hash(value.password, BCRYPT_ROUNDS);

  await AuthModel.update(user._id, {
    password: hashedPassword,
    updatedAt: new Date()
  });

  await SessionModel.revokeAllByUserId(user._id);

  return res.status(200).json({
    success: true,
    message: "Password reset successfully. Please login again."
  });
});



const changePassword = asyncHandler(async (req, res) => {
  const schema = Joi.object({
    currentPassword: Joi.string().required(),
    newPassword: Joi.string().min(8).max(100).required(),
    confirmPassword: Joi.string()
      .valid(Joi.ref("newPassword"))
      .required()
  });

  const { error, value } = schema.validate(req.body);

  if (error) {
    throw new AppError("Invalid password data", 400, "INVALID_PASSWORD_DATA");
  }

  const user = await AuthModel.getById(req.user.sub);

  if (!user) {
    throw new AppError("User not found", 404, "USER_NOT_FOUND");
  }

  const isValid = await bcrypt.compare(
    value.currentPassword,
    user.password
  );

  if (!isValid) {
    throw new AppError("Current password is incorrect", 401, "INVALID_PASSWORD");
  }

  const hashedPassword = await bcrypt.hash(
    value.newPassword,
    BCRYPT_ROUNDS
  );

  await AuthModel.update(user._id, {
    password: hashedPassword,
    updatedAt: new Date()
  });

  await SessionModel.revokeAllByUserId(user._id);

  return res.status(200).json({
    success: true,
    message: "Password changed successfully. Please login again."
  });
});





module.exports = {
    getAll,register,login,getMe,updateMe,updateUser,deleteUser,refresh,logout,forgotPassword,resetPassword,changePassword
}