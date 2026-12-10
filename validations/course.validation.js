const joi = require("joi");
const { validate } = require("../middleware/validate.middleware");


const courseSchema = joi.object({
    title: joi.string().trim().required(),
    code: joi.string().trim().required(),
    faculty: joi.string().trim().required(),
    department: joi.string().trim().required(),
    isActive: joi.boolean().optional(),
    lecturerInCharge: joi.string().trim().required()
})

module.exports = {
    courseSchemaValidation: validate(courseSchema)
}