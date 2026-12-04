const express = require("express");
const router = express.Router();
const departmentController = require("../controllers/department.controller");
const departmentData = require("../validations/department.validation");

const csrfProtection = require("../middleware/csrf.middleware");
const passport = require("../config/passport.config");

const isAuth = passport.authenticate('jwt', { session: false });

// Routes
router.post('/add', csrfProtection, isAuth, departmentData.addDepartment, departmentController.add_Department);
router.get('/', csrfProtection, isAuth, departmentController.all_Department);
router.put('/:id', csrfProtection, isAuth, departmentData.addDepartment, departmentController.edit_Department);
router.patch('/:id', csrfProtection, isAuth, departmentController.Department_Status);

module.exports = router;