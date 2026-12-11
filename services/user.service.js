const User = require("../models/user.model");
const BlacklistedToken = require("../models/blacklist.model");
const RefreshToken = require("../models/refreshToken.model");
const Department = require("../models/department.model");
const bcrypt = require("bcryptjs");
const dotenv = require("dotenv");
const crypto = require("crypto");
const AppError = require("../utils/AppError.utils");
const hashedToken = require("../utils/hash.utils");
const mongoose = require("mongoose");
const { normalizePhoneNumber } = require("../utils/numberNormalization.utils");
const passwordHash = require("../utils/hashedPassword");


dotenv.config();

// Create or Register user
const createUser = async (data) => {
    if (!data.first_name || !data.last_name) {
        throw new AppError("All fields required", 400)
    }

    const existingEmail = await User.findOne({
        email: data.email
    })

    if (existingEmail) {
        throw new AppError("Email already exists", 409)
    }

    const existingPhoneNumber = await User.findOne({
        phone_number: normalizePhoneNumber(data.phone_number)
    })

    if (existingPhoneNumber) {
        throw new AppError("Phone number already exists", 409)
    }

    const hashedPwd = await bcrypt.hash(data.password, 10)

    const newUser = new User({
        first_name: data.first_name,
        last_name: data.last_name,
        email: data.email,
        phone_number: normalizePhoneNumber(data.phone_number),
        password: hashedPwd
    })

    await newUser.save();

    const user = newUser.toObject();
    delete user.password;
    delete user.resetToken;
    delete user.resetExpires;

    return user;
}


// Login user
const loginUser = async (data) => {

    const { credentials, password } = data;

    if (!credentials || !password) {
        throw new AppError("All fields required", 400)
    }

    const user = await User.findOne({
        $or: [
            { email: credentials },
            { first_name: credentials }
        ]
    })

    if (!user) {
        throw new AppError("Invalid credentials", 404)
    }

    if (!user.active) {
        throw new AppError("Account not activated", 404)
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
        throw new AppError("Invalid credentials", 404)
    }

    const updateUserLogin = await User.findByIdAndUpdate(
        user._id,
        {
            last_login: new Date()
        }
    )

    const userData = user.toObject();
    delete userData.password;
    delete userData.refreshTokens;

    return userData;
}

// User profile
const userProfile = async (userId) => {
    const user = await User.findById(userId).select('-password -resetToken -resetExpires')
    .populate('department', 'department faculty');

    // console.log(user)
    if (!user) {
        throw new AppError("User not found", 404);
    }

    if (!user.active) {
        throw new AppError("Unauthorized", 401);
    } 
    
    return user;
}

// Save a new refresh token
const saveRefreshToken = async (userId, token) => {
    const hashed = hashedToken(token)
    const newToken = new RefreshToken({
        user: userId,
        token: hashed
    });
    // console.log(newToken)
    await newToken.save();
    return newToken;
}

// Revoke specific refresh token
const revokeRefreshToken = async (userId, token) => {
    const hashed = hashedToken(token);
    const result = await RefreshToken.deleteOne({
        user: userId,
        token: hashed
    })
    return result.deletedCount > 0;
}

// Check for refresh token validity 
const isRefreshTokenValid = async (userId, token) => {
    const hashed = hashedToken(token);
    const result = await RefreshToken.findOne({
        user: userId,
        token: hashed
    })
    return result;
}

// Revoke all refresh token
const revokeAllRefreshToken = async (userId) => {
    await RefreshToken.deleteMany({ user: userId })
}

// Revoke other refresh token
const revokeOtherRefreshToken = async (userId, token) => {
    const hashed = hashedToken(token);
    await RefreshToken.deleteMany({ 
        user: userId,
        token: { $ne: hashed }
     })
}

// Blacklist an access token
const blacklistToken = async (jti, exp) => {
    const expiresAt = new Date(exp * 1000);

    await BlacklistedToken.create({
        jti,
        expiresAt
    });
};

// check if an access token is blacklisted
const isTokenBlacklisted = async (jti) => {
    const token = await BlacklistedToken.findOne({ jti });
    return token;
};

// Change Passowrd
const changePassword = async (userId, data) => {

    if (!userId) {
        throw AppError("Unauthorized User", 401)
    }

    const user = await User.findById(userId)

    if (!user) {
        throw AppError("User not found", 404)
    }

    if (!data.password || !data.newPassword) {
        throw AppError("All fields required", 400)
    }

    // Compare old and new passwords
    const comaparePassword = await bcrypt.compare(data.password, user.password)

    if (!comaparePassword) {
        throw new AppError("Old password do not match", 400)
    }

    const isMatch = await bcrypt.compare(data.newPassword, user.password)

    if (isMatch) {
        throw new AppError("New and old passwords cannot be the same", 400)
    }

    // New hashed password
    const hashedPwd = await bcrypt.hash(data.newPassword, 10)

    // Update password
    const updatedPassword =  await User.findByIdAndUpdate(
        user._id,
        {
            password: hashedPwd
        }
    )

    await updatedPassword.save();

    const result = updatedPassword.toObject();
    delete result.password;
    delete result.refreshTokens;
    delete result.resetExpires;

    return {
        user: result
    }
}

// Forget password
const forgetPassword = async (data) => {
    if (!data.email) {
        throw new AppError("Email is required", 400);
    }

    const existingUser = await User.findOne({
        email: data.email
    }).select('-password')
    if(existingUser) {
        // throw new AppError("Invalid email", 404)
    

        const resetToken = crypto.randomBytes(32).toString('hex');
        const hashedResetToken = hashedToken(resetToken);

        existingUser.resetToken = hashedResetToken;
        existingUser.resetExpires = new Date(Date.now() + 30 * 60 * 1000);

        await existingUser.save();
        const result = existingUser.toObject();
        delete result.password;
        delete result.refreshTokens;
        delete result.resetExpires;

        const resetUrl = `${process.env.FRONTEND_URL}/user/reset-password?token=${resetToken}`;
        console.log(resetUrl)
    }
    return null;
}

const resetPassword = async (token, data) => {
    const hashToken = hashedToken(token);
    
    const existingToken = await User.findOne({ 
        resetToken: hashToken,
        resetExpires:{ $gt: Date.now() }
    });

    if (!existingToken) {
        throw new AppError("Invalid or expired reset token", 400)
    }

    if (!data.newPassword) {
        throw new AppError("All fields are required", 400);
    }

    const isMatch = await bcrypt.compare(data.newPassword, existingToken.password)

    if (isMatch) {
        throw new AppError("New password cannot be the same as old", 400)
    }

    // New hashed password
    const hashedPwd = await bcrypt.hash(data.newPassword, 10)

    // Update password
    const updatedPassword =  await User.findByIdAndUpdate(
        existingToken._id,
        {
            password: hashedPwd,
            resetToken: null,
            resetExpires: null
        },
        {
            new: true,
            runValidators: true
        }
    )

    const user = updatedPassword.toObject();
    delete user.password;
    delete user.refreshTokens;
    delete user.resetExpires;

    return user
}

// Soft user delete
const userDelete = async (userId, targetId) => {
    if (!userId) {
        throw new AppError("Unauthorized user", 401);
    }

    const userAuth = await User.findById(userId)
    if (!userAuth) {
        throw new AppError('User not found', 400)
    }
    
    if (!mongoose.Types.ObjectId.isValid(targetId)) {
        throw new AppError("Invalid taget Id", 400);
    }
    
    const user = await User.findById(targetId).select('-password -resetToken -resetExpires');
    if (!user) {
        throw new AppError("User not found", 404);
    }

    if ((userAuth.role !== "admin") && (userId !== targetId)) {
        throw new AppError("Forbidden access", 403);
    }

    let status;
    let msg;
    if (!user.active) {
        status = true;
        msg = 'Account successfully activated'
    } else {
        status = false;
        msg = 'Account successfully deactivated'
    }

    user.active = status;
    await user.save()
    return{ user, msg };

} 

const getUsers = async (userId, page, pageSize, search) => {
     if (!userId) {
        throw new AppError("Unauthorized user", 401);
    }

    const user = await User.findById(userId).populate('department', 'department')
    if (!user) {
        throw new AppError("User not found", 404)
    }

    if (!user.active) {
        throw new AppError("Unauthorized user", 403)
    }

    const allowedRole = ['student', 'user', 'aspirant']
    if (allowedRole.includes(user.role)) {
        throw new AppError('Forbidden Request', 403)
    }

    let queryFilter = {};

    if (search) {
        const searchValue = {
            $regex: search, $options: 'i'
        };


        queryFilter = {
            $or: [
                {first_name: searchValue},
                {last_name: searchValue},
                {email: searchValue},
                {department: searchValue},
                {gender: searchValue}
            ]
        }
    }


    
    const users = await User.find(queryFilter)
    .populate('department', 'department faculty')
    .sort({ createdAt: -1 })
    .skip((page - 1) * pageSize)
    .limit(pageSize)
    .select('-password -resetToken -resetExpires')
    .lean()
    const total = await User.countDocuments(queryFilter);

    return { users, total };
} 

const editUser = async (userId, data, targetId) => {
    if (!mongoose.Types.ObjectId.isValid(userId)) {
        throw new AppError('Unauthorized User', 401)
    }

    const userAuth = await User.findById(userId);
    if (!userAuth) {
        throw new AppError("User does not exist", 400)
    }

    if (!userAuth.active) {
        throw new AppError("Account not activated")
    }

    if (!mongoose.Types.ObjectId.isValid(targetId)) {
        throw new AppError('Invalid user', 400)
    }

    if ((userId !== targetId) && (userAuth.role !== 'admin')) {
        throw new AppError('Forbidden Access', 403)
    }

    if (data.phone_number) {
        data.phone_number = normalizePhoneNumber(data.phone_number)
        data.next_Of_Kin_Number = normalizePhoneNumber(data.next_Of_Kin_Number)
    }
    const { department: departmentData, faculty: facultyData, ...restData } = data;
    const existingDepartment = await Department.findOne({
        department: departmentData
    }).populate('faculty', 'faculty')

    if (!existingDepartment) {
        throw new AppError("Department do not exist", 404)
    }

    if (facultyData !== existingDepartment.faculty.faculty) {
        throw new AppError("Faculty do not exist", 404)
    }

    const updatedUser = await User.findByIdAndUpdate(
        targetId,
        {
            ...restData,
            department: existingDepartment._id,
            faculty: existingDepartment.faculty._id,
            completed: true
        },
        {
            returnDocument: 'after',
            runValidatords:true
        }
    ).select('-password -resetToken -resetExpires').populate('department', 'department')

    return {
        user: updatedUser
    }
}

const usersProfile = async (userId, targetId) => {
    if (!mongoose.Types.ObjectId.isValid(userId)) {
        throw new AppError('Unauthorized User', 401)
    }

    if (!mongoose.Types.ObjectId.isValid(targetId)) {
        throw new AppError('Invalid user', 400)
    }

    const userAuth = await User.findById(userId).populate('department', 'department faculty')
    if (!userAuth) {
        throw new AppError("User does not exist", 400)
    }

     if (!userAuth.active) {
        throw new AppError("Account not activated", 401)
    }

    const allowedRole = ['student', 'user', 'aspirant']
    if ((allowedRole.includes(userAuth.role)) && (userId !== targetId)) {
        throw new AppError('Forbidden Access', 403)
    }
    const user = await User.findById(targetId).select('-password -resetToken -resetExpires').populate('department', 'department faculty');

    if (!user) {
        throw new AppError("User not found", 404);
    } 
    
    return user;
}

const addUser = async (userId, data, status) => {
    const userAuth = await User.findById(userId);

    if (!userAuth) {
        throw new AppError("User do not exist", 400)
    }

    if (!userAuth.active) {
        throw new AppError("Account not activated", 401 )
    }

    if (userAuth.role !== 'admin') {
        throw new AppError("Forbidden Access", 403)
    }

    const existingEmail = await User.findOne({
        email: data.email
    });

    if (existingEmail) {
        throw new AppError('Email already exists', 409)
    }

    const phone_no =  normalizePhoneNumber(data.phone_number)
    const existingPhoneNumber = await User.findOne({
        phone_number: phone_no
    });

    if (existingPhoneNumber) {
        throw new AppError('Phone number already exists', 409)
    }

    const firstName = data.first_name;
    const pwd = `${firstName}12345`

    const hashedPwd = await passwordHash(pwd)

    let userStatus;
    console.log(status)
    if (status === 'staff' || status === 'student') {
        userStatus = status
    } else {
        userStatus = 'user'
    }

    const newUser = new User({
        first_name: data.first_name,
        last_name: data.last_name,
        email: data.email,
        role: userStatus,
        phone_number: phone_no,
        password: hashedPwd
    })

    await newUser.save();

    const user = newUser.toObject();
    delete user.password;
    delete user.resetToken;
    delete user.resetExpires;

    return user;

}

const roleAllocation = async (userId, data, targetId) => {
    if (!mongoose.Types.ObjectId.isValid(userId)) {
        throw new AppError('Unauthorized User', 401)
    }

    if (!mongoose.Types.ObjectId.isValid(targetId)) {
        throw new AppError('Invalid user', 400)
    }

    const userAuth = await User.findById(userId)
    if (!userAuth) {
        throw new AppError("User not found", 404)
    }

    if (!userAuth.active) {
        throw new AppError("Account not activated", 400)
    }

    if (!userAuth.role === 'admin') {
        throw new AppError("Forbidden Access", 403)
    }

    const updatedUser = await User.findByIdAndUpdate(
        targetId,
        {
            role: data.role
        },
        {
            returnDocument: 'after'
        }
    )
    .select('-password -resetToken -resetExpires')

    if (!updatedUser) {
        throw new AppError("Record not found", 404)
    }

    return {
        user: updatedUser
    }
}

module.exports =  {
    createUser,
    loginUser,
    userProfile,
    saveRefreshToken,
    revokeRefreshToken,
    isRefreshTokenValid,
    revokeAllRefreshToken,
    revokeOtherRefreshToken,
    blacklistToken,
    isTokenBlacklisted,
    changePassword,
    forgetPassword,
    resetPassword,
    userDelete,
    getUsers,
    editUser,
    usersProfile,
    addUser,
    roleAllocation
}