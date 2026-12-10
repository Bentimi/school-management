const courseService = require("../services/course.service");

const create_Course = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const data = req.body;

        const result = await courseService.createCourse(userId, data);
        res.status(201).json({
            status: 'Success',
            message: 'Course added successfully',
            result
        })
    } catch (e) {
        console.log(e)
        next (e)
    }
}

const all_Courses = async (req, res, next) => {
    try {
        const userId = req.user.id
        const result = await courseService.allCourses(userId)
        res.success(result, "Courses retrieved successfully")
    } catch (e) {
        console.log(e)
        next (e)
    }
}

const edit_Course = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const data = req.body;
        const courseId = req.params.id;

        const result = await courseService.editCourse(userId, data, courseId)
        res.success(result, "Course Updated Successfully")
    } catch (e) {
        console.log(e)
        next (e)
    }
}

module.exports = {
    create_Course,
    all_Courses,
    edit_Course
}