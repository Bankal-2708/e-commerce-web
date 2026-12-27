import express from 'express';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { protect } from '../middleware/auth.js';
import sendEmail from '../utils/sendEmail.js';
import { Otp } from '../models/Otp.js';

const router = express.Router();
const JWT_EXPIRY = '7d';
const COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

// Helper to generate JWT and set it in a secure cookie
const sendTokenResponse = (user, statusCode, res, message) => {
  const token = jwt.sign(
    { id: user._id, role: user.userRole },
    process.env.JWT_SECRET,
    { expiresIn: JWT_EXPIRY }
  );

  const cookieOptions = {
    maxAge: COOKIE_MAX_AGE,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  };

  res.cookie('token', token, cookieOptions);
  
  return res.status(statusCode).json({
    success: true,
    message,
    user: {
      id: user._id,
      fullName: user.fullName,
      email: user.email,
      role: user.userRole,
      userRole: user.userRole,
      upiId: user.upiId,
      createdAt: user.createdAt,
    },
  });
};

// ==========================================
// 1. Signup Flow (Send OTP & Verify)
// ==========================================

const sendOtp = async (req, res) => {
  try {
    const { email, userRole, role } = req.body;
    const requestedRole = userRole ?? role;
    const suppliedRoles = [userRole, role].filter((value) => value !== undefined && value !== null);
    if (suppliedRoles.some((value) => !['customer', 'seller'].includes(value))) {
      return res.status(suppliedRoles.includes('admin') ? 403 : 400).json({ success: false, message: 'Registration is limited to customer and seller accounts' });
    }
    if (!email) return res.status(400).json({ success: false, message: 'Email is required' });

    const normalizedEmail = email.toLowerCase().trim();
    
    // Make sure the email isn't already taken
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'An account with this email already exists' });
    }

    // Generate a random 6-digit code
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    // Clean up any old OTPs for this email before saving the new one
    await Otp.deleteMany({ email: normalizedEmail });
    await Otp.create({ email: normalizedEmail, otp });

    // Fire off the email
    await sendEmail({
      email: normalizedEmail,
      subject: 'Your Oryanta Verification Code',
      html: `<h3>Welcome to Oryanta!</h3><p>Your verification code is: <b style="font-size:24px; letter-spacing: 2px;">${otp}</b></p><p>This code will expire in 10 minutes.</p>`
    });

    return res.status(200).json({ success: true, message: 'OTP sent successfully' });
  } catch (error) {
    console.error('Send OTP error:', error);
    return res.status(500).json({ success: false, message: 'Failed to send OTP' });
  }
};

const verifyOtpAndRegister = async (req, res) => {
  try {
    const { fullName, email, password, userRole, role, upiId, otp } = req.body;
    const requestedRole = userRole ?? role;
    const suppliedRoles = [userRole, role].filter((value) => value !== undefined && value !== null);
    if (suppliedRoles.some((value) => !['customer', 'seller'].includes(value))) {
      return res.status(suppliedRoles.includes('admin') ? 403 : 400).json({ success: false, message: 'Registration is limited to customer and seller accounts' });
    }

    if (!fullName || !email || !password || !otp) {
      return res.status(400).json({ success: false, message: 'Please provide all required fields' });
    }
    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters long' });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Check if the OTP they entered matches what's in the DB
    const otpRecord = await Otp.findOne({ email: normalizedEmail, otp });
    if (!otpRecord) {
      return res.status(400).json({ success: false, message: 'Invalid or expired OTP' });
    }

    // OTP is good, let's create the user
    const user = await User.create({
      fullName: fullName.trim(),
      email: normalizedEmail,
      password,
      userRole: requestedRole === 'seller' ? 'seller' : 'customer',
      upiId: requestedRole === 'seller' && upiId ? upiId.trim() : null,
    });

    // Don't need the OTP anymore
    await Otp.deleteOne({ _id: otpRecord._id });

    return sendTokenResponse(user, 201, res, 'Registration successful');
  } catch (error) {
    console.error('Verify OTP error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error during verification',
    });
  }
};


// 2. Forgot / Reset Password Flow
 
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ success: false, message: 'Email is required' });

    const normalizedEmail = email.toLowerCase().trim();
    
    // Let's make sure this person actually has an account
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(404).json({ success: false, message: 'No account found with this email' });
    }

    // Generate a fresh 6-digit reset code
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    // Clear out any old OTPs and save the new one
    await Otp.deleteMany({ email: normalizedEmail });
    await Otp.create({ email: normalizedEmail, otp });

    // Send the reset email
    await sendEmail({
      email: normalizedEmail,
      subject: 'Oryanta Password Reset Code',
      html: `<h3>Password Reset Request</h3>
             <p>Your reset code is: <b style="font-size:24px; letter-spacing: 2px;">${otp}</b></p>
             <p>This code expires in 10 minutes. If you didn't request this, just ignore this email.</p>`
    });

    return res.status(200).json({ success: true, message: 'Reset code sent to email' });
  } catch (error) {
    console.error('Forgot password error:', error);
    return res.status(500).json({ success: false, message: 'Failed to send reset code' });
  }
};

const resetPassword = async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;
    const normalizedEmail = email.toLowerCase().trim();

    if (!otp || !newPassword) {
      return res.status(400).json({ success: false, message: 'OTP and new password are required' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }

    // Validate the OTP first
    const otpRecord = await Otp.findOne({ email: normalizedEmail, otp });
    if (!otpRecord) {
      return res.status(400).json({ success: false, message: 'Invalid or expired OTP' });
    }

    // Find the user and update their password
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Set the new password. (Mongoose will automatically hash it via the pre-save hook)
    user.password = newPassword; 
    await user.save();

    // Clean up the OTP after successful reset
    await Otp.deleteOne({ _id: otpRecord._id });

    return res.status(200).json({ success: true, message: 'Password reset successful' });
  } catch (error) {
    console.error('Reset password error:', error);
    return res.status(500).json({ success: false, message: 'Failed to reset password' });
  }
};

 // 3. Auth Routes (Login, Logout, Me)
 
const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide email and password' });
    }

    // We need to explicitly select the password field since it's usually hidden by default
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }
    if (user.isBlocked) {
      return res.status(403).json({ success: false, message: 'Your account has been blocked. Contact support.' });
    }

    return sendTokenResponse(user, 200, res, 'Logged in successfully');
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error during login',
    });
  }
};

const logout = async (req, res) => {
  try {
    // Clear the cookie by setting its expiry to the past
    res.cookie('token', '', {
      httpOnly: true,
      expires: new Date(0),
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    });
    return res.status(200).json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error during logout',
    });
  }
};

const getMe = async (req, res) => {
  try {
    // req.user is populated by the 'protect' middleware
    return res.status(200).json({ success: true, user: req.user });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error fetching user profile',
    });
  }
};

 // Mount the Routes
 
// Signup flow
router.post('/send-otp', sendOtp);
router.post('/verify-otp', verifyOtpAndRegister);

// Password reset flow
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);

// Standard auth
router.post('/login', login);
router.post('/logout', logout);
router.get('/me', protect, getMe);

export default router;





