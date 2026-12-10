const Course = require("../models/course.model");
const User = require("../models/user.model");
const Department = require("../models/department.model")
const AppError = require("../utils/AppError.utils");
const { uniqueCheck } = require("../utils/valueChecker");
const mongoose = require("mongoose")

const createCourse = async (userId, data) => {
    const userAuth = await User.findById(userId);

    if (!userAuth) {
        throw new AppError('Unauthorized user', 403)
    }

    if (!userAuth.active) {
        throw new AppError("Account not activated", 403)
    }

    if (!data.title || !data.code || !data.faculty || !data.department) {
        throw new AppError("All fields required", 400)
   }

    // if (!data.title || !data.code || !data.lecturerIncharge || !data.department || !data.faculty) {
    //     throw new AppError("All fields required", 400)
    // }

    if (!mongoose.Types.ObjectId.isValid(data.lecturerIncharge)) {
        throw new Error("Invalid user", 400)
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
    }).populate("faculty", "faculty").populate('users', 'last_name first_name')

    if (!existingDepartment) {
        throw new AppError("Department do not exist", 404)
    }

    if (existingDepartment.faculty.faculty !== data.faculty) {
        throw new AppError("Faculty do not exist", 404)
    }

    // const existingLecturer = existingDepartment.users.filter((lec) => lec._id ===  )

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

const allCourses = async (userId) => {
    const userAuth = await User.findById(userId)
    if (!userAuth) {
        throw new AppError("User not found", 404)
    }

    if (!userAuth.active) {
        throw new AppError("Account not activated", 403)
    }

    const courses = await Course.find()
    .populate("createdBy", "last_name first_name email")
    .populate("lastUpdatedBy", "last_name first_name email")
    .populate("department", "department")
    .populate("faculty", "faculty")
    .populate("lecturerInCharge", "first_name last_name")
    const total = courses.length;
    const active = courses.filter((c) => c.isActive).length;
    const inActive = total - active;

    if (!courses) {
        throw new AppError("No course found", 404)
    }

    return {
        courses,
        active,
        inActive,
        total
    }
}

const editCourse = async (userId, data, courseId) => {
    const userAuth = await User.findById(userId);
     if (!userAuth) {
        throw new AppError("User not found", 404)
     }

     if (!userAuth.active) {
        throw new AppError("Account not activated", 403);
     }

    //  const notAllowedRoles = ['user', 'student', 'principal', 'staff', 'aspirant', 'lecturer']

     if (!userAuth.role === 'admin') {
        throw new AppError("Forbidden Access", 403)
    }

    if (!mongoose.Types.ObjectId.isValid(courseId)) {
        throw new AppError("Invalid course", 400)
    }

    console.log(data)

     if (!data.title || !data.code || !data.faculty || !data.department || !data.lecturerInCharge) {
         throw new AppError("All fields required", 400)
    }

    const existingCourse = await Course.findOne({
        _id: {
            $ne: courseId
        },
        title: uniqueCheck(data.title),
        code: uniqueCheck(data.code)
    })

    if (existingCourse) {
        throw new AppError('Course already exists', 409)
    }

    // console.log(data.lecturerIncharge)
    const existingUser = await User.findById(data.lecturerInCharge)

    if (!existingUser) {
        throw new AppError("User not found", 404)
    }

    if (existingUser.role !== 'lecturer') {
        throw new AppError("Invalid lecturer", 400)
    }


    const { department: departmentData, faculty:facultyData, ...restData } = data
    const updatedCourse =  await Course.findByIdAndUpdate(
        courseId,
        {
            ...restData,
            lastUpdatedBy: userAuth._id
        }, {
            returnDocument: "after",
            revalidators: true
        }

        )

        console.log(updatedCourse)
    if (!updatedCourse) {
        throw new AppError("Course do not exist", 404)
    }

    return {
        course: updatedCourse
    }

}

module.exports = {
    createCourse,
    allCourses,
    editCourse
}