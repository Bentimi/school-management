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

module.exports = {
    create_Course
}