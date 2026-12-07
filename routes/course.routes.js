const express = require("express");
const router = express.Router();


const csrfProtection = require("../middleware/csrf.middleware");
const passpert = require("../config/passport.config");
const passport = require("../config/passport.config");

const isAuth = passport.authenticate('jwt', { session: false });

// Routes
// router.post('/add', csrfProtection, isAuth)

module.exports = router;