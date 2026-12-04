const User = require("../models/user.model");
const Department = require("../models/department.model");
const Faculty = require("../models/faculty.model");
const AppError = require("../utils/AppError.utils");
const mongoose = require("mongoose");
const { uniqueCheck } = require("../utils/valueChecker");

const addDepartment = async (userId, data) => {
    const userAuth = await User.findById(userId);

    if (!userAuth) {
        throw new AppError("User not found", 404)
    }

    if (!userAuth.active) {
        throw new AppError("Account not activated", 403)
    }

    const notAllowedRoles  = ['student', 'lecturer', 'staff'];

    if (notAllowedRoles.includes(userAuth.role)) {
        throw new AppError("Forbidden Access", 403)
    }

    if (!data.department || !data.faculty) {
        throw new AppError("All fields required", 400)
    }

    const existingFaculty = await Faculty.findById(data.faculty);

    if (!existingFaculty) {
        throw new AppError("Faculty not found", 404);
    }

    const existingDepartment = await Department.findOne({
        department: uniqueCheck(data.department)
    })

    if (existingDepartment) {
        throw new AppError("Department already exists", 409)
    }

    const newDepartment = new Department({
        department: data.department,
        faculty: existingFaculty._id,
        createdBy: userId,
        isActive: data.isActive || false
    })

    await newDepartment.save();

    return {
        department: newDepartment
    }
}

const allDepartment = async (userId, page, pageSize, search) => {
    const userAuth = await User.findById(userId);

    if (!userAuth) {
        throw new AppError("User not found", 404)
    }

    if (!userAuth.active) {
        throw new AppError("Account not activated", 403)
    }

    const departments = await Department.find()
    .populate('faculty', 'faculty')
    .populate('createdBy', 'first_name last_name email')
    .populate('lastUpdatedBy', 'first_name last_name email')

    const total = departments.length;
    const activeTotal = departments.filter((dept) => dept.isActive).length
    const inActiveTotal = total-activeTotal

    return { departments, total, activeTotal, inActiveTotal };

}

const editDepartment = async (userId, departmentId, data) => {
    const userAuth = await User.findById(userId);

    if (!userAuth) {
        throw new AppError('User not found', 404)
    }

    if (!userAuth.active) {
        throw new AppError("Account not activated", 403)
    }

    const notAllowedRoles  = ['student', 'lecturer', 'staff'];

    if (notAllowedRoles.includes(userAuth.role)) {
        throw new AppError("Forbidden Access", 403)
    }

    if (!data.department || !data.faculty) {
        throw new AppError("All fields required", 400)
    }

    if (!mongoose.Types.ObjectId.isValid(departmentId)) {
        throw new AppError("Inavlid department", 400)
    }

    const existingFaculty = await Faculty.findById(data.faculty);

    if (!existingFaculty) {
        throw new AppError("Faculty not found", 404);
    }


    const existingDepartment = await Department.findOne({
        department: uniqueCheck(data.department),
        _id: {
            $ne: departmentId
        }
    });

    if (existingDepartment) {
        throw new AppError('Department already exists', 409)
    }

    const updatedDepartment = await Department.findByIdAndUpdate(
        departmentId,
        {
            ...data,
            lastUpdatedBy: userAuth._id
        }, {
            returnDocument: "after",
            revalidators: true
        }
    )
    .populate('faculty', 'faculty')
    .populate('createdBy', 'first_name last_name email')
    .populate('lastUpdatedBy', 'first_name last_name email')

    if (!updatedDepartment) {
        throw new AppError("Faculty do not exist", 404)
    }

    return {
        department: updatedDepartment
    }
}

const departmentStatus = async (userId, departmentId) => {
    const userAuth = await User.findById(userId);
    
    if (!userAuth) {
        throw new AppError('User not found', 404)
    }

    if (!mongoose.Types.ObjectId.isValid(departmentId)) {
        throw new AppError('Invalid department', 400)
    }

    const existingDepartment = await Department.findById(departmentId)

    let isStatus;
    let msg;

    if (existingDepartment.isActive) {
        isStatus = false;
        msg = 'Department successfully deactivated'
    } else {
        isStatus = true;
        msg = 'Department successfully activated'
    }

    existingDepartment.isActive = isStatus;
    await existingDepartment.save()

    return {
        department: existingDepartment,
        msg
    }
}
module.exports = {
    addDepartment,
    allDepartment,
    editDepartment,
    departmentStatus
}