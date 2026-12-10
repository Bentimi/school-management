const express = require("express");
const router = express.Router();
const courseController = require("../controllers/course.controller")

const csrfProtection = require("../middleware/csrf.middleware");
const passport = require("../config/passport.config");

const isAuth = passport.authenticate('jwt', { session: false });

const courseValidation = require("../validations/course.validation");

// Routes
router.post('/add', csrfProtection, isAuth, courseValidation.courseSchemaValidation, courseController.create_Course)
router.get('/', csrfProtection, isAuth, courseController.all_Courses)
router.patch('/:id', csrfProtection, isAuth, courseValidation.courseSchemaValidation, courseController.edit_Course)

module.exports = router;