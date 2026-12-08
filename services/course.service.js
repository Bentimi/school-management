const Course = require("../models/course.model");
const User = require("../models/user.model");
const AppError = require("../middleware/errorHandler.middleware");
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

    const newCourse = new Course({
        title: data.title,
        code: data.code,
        department: data.dapartment,
    })

    await newCourse.save()

    return {
        course: newCourse
    }


}

module.exports = {
    createCourse
}