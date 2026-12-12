const express = require('express');
const { handleGoogleLogin } = require('./auth.routes');

const router = express.Router();
router.post('/google', handleGoogleLogin);
module.exports = router;
