import express from 'express';
import { register, login, logout, getMe } from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

// Ab FormData nahi, direct JSON aa raha hai
router.post('/register', register);
router.post('/signup', register);

router.post('/login', login);
router.post('/logout', logout);
router.get('/me', protect, getMe);

export default router;