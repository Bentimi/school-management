const Course = require("../models/course.model");
const User = require("../models/user.model");
const Department = require("../models/department.model")
const AppError = require("../utils/AppError.utils");
const { uniqueCheck } = require("../utils/valueChecker");

const createCourse = async (userId, data) => {
    const userAuth = await User.findById(userId);

    if (!userAuth) {
        throw new AppError('Unauthorized user', 403)
    }

    if (!userAuth.active) {
        throw new AppError("Account not activated", 403)
    }

    if (!data.title || !data.code || !data.lectuererInCharger || !data.dapartment || !data.faculty) {
        throw new AppError("All fields required", 400)
    }

    const existingCourse = await Course.findOne({
        title: uniqueCheck(data.title)
    })

    if (existingCourse) {
        throw new AppError("Course title exists", 409)
    }

    const existingCode = await Course.findOne({
        code: uniqueCheck(data.code)
    })

    if (existingCode) {
        throw new AppError("Course code exists", 409)
    }

    const existingDepartment = await Department.findOne({
        department: data.department
    }).populate("faculty", "faculty")

    if (!existingDepartment) {
        throw new AppError("Department do not exist", 404)
    }

    if (existingDepartment.faculty.faculty !== data.faculty) {
        throw new AppError("Faculty do not exist", 404)
    }

    const newCourse = new Course({
        title: data.title,
        code: data.code,
        isActive: data.isActive,
        department: existingDepartment._id,
        faculty: existingDepartment.faculty._id,
        createdBy: userAuth._id
    })

    await newCourse.save()

    return {
        course: newCourse
    }


}

module.exports = {
    createCourse
}