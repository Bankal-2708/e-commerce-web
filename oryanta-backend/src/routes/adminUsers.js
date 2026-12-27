import express from 'express';
import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { protect } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/admin.js';

const router = express.Router();
const allowedRoles = ['customer', 'seller', 'admin'];

router.use(protect, requireAdmin);

const serializeUser = (user) => ({
  id: user._id,
  _id: user._id,
  name: user.fullName,
  fullName: user.fullName,
  email: user.email,
  role: user.userRole,
  userRole: user.userRole,
  isBlocked: Boolean(user.isBlocked),
  blockedReason: user.blockedReason || '',
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

const validId = (id) => mongoose.isValidObjectId(id);
const validEmail = (email) => /^\S+@\S+\.\S+$/.test(email);
const handleDuplicate = (error, res) => {
  if (error?.code === 11000) {
    res.status(409).json({ success: false, message: 'A user with this email already exists' });
    return true;
  }
  return false;
};

router.get('/', async (req, res, next) => {
  try {
    const { search = '', role = '', status = '' } = req.query;
    if (typeof search !== 'string' || typeof role !== 'string' || typeof status !== 'string') {
      return res.status(400).json({ success: false, message: 'Invalid user filters' });
    }
    if (role && !allowedRoles.includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid role filter' });
    }
    if (status && !['active', 'blocked'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status filter' });
    }

    const filters = {};
    if (search.trim()) {
      const escapedSearch = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filters.$and = [{ $or: [
        { fullName: { $regex: escapedSearch, $options: 'i' } },
        { email: { $regex: escapedSearch, $options: 'i' } },
      ] }];
    }
    if (role) filters.userRole = role;
    if (status === 'blocked') filters.isBlocked = true;
    if (status === 'active') {
      filters.$and = [...(filters.$and || []), { $or: [{ isBlocked: false }, { isBlocked: { $exists: false } }] }];
    }

    const [records, total, customers, sellers, admins, blocked] = await Promise.all([
      User.find(filters).select('-password').sort({ createdAt: -1 }),
      User.countDocuments(),
      User.countDocuments({ userRole: 'customer' }),
      User.countDocuments({ userRole: 'seller' }),
      User.countDocuments({ userRole: 'admin' }),
      User.countDocuments({ isBlocked: true }),
    ]);

    return res.json({
      success: true,
      users: records.map(serializeUser),
      counts: { total, customers, sellers, admins, blocked },
    });
  } catch (error) {
    return next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;
    if (![name, email, password, role].every((value) => typeof value === 'string' && value.trim())) {
      return res.status(400).json({ success: false, message: 'Name, email, password, and role are required' });
    }
    if (!validEmail(email.trim())) return res.status(400).json({ success: false, message: 'Enter a valid email address' });
    if (password.length < 6) return res.status(400).json({ success: false, message: 'Password must be at least 6 characters long' });
    if (!allowedRoles.includes(role)) return res.status(400).json({ success: false, message: 'Invalid role' });

    const normalizedEmail = email.trim().toLowerCase();
    if (await User.exists({ email: normalizedEmail })) {
      return res.status(409).json({ success: false, message: 'A user with this email already exists' });
    }

    const user = new User({ fullName: name.trim(), email: normalizedEmail, password, userRole: role });
    await user.save();
    return res.status(201).json({ success: true, user: serializeUser(user) });
  } catch (error) {
    if (handleDuplicate(error, res)) return;
    if (error.name === 'ValidationError') return res.status(400).json({ success: false, message: error.message });
    return next(error);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid user id' });
    const user = await User.findById(req.params.id).select('-password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    const { name, email, role, password } = req.body;
    if (name !== undefined) {
      if (typeof name !== 'string' || !name.trim()) return res.status(400).json({ success: false, message: 'Name cannot be empty' });
      user.fullName = name.trim();
    }
    if (email !== undefined) {
      if (typeof email !== 'string' || !validEmail(email.trim())) return res.status(400).json({ success: false, message: 'Enter a valid email address' });
      const normalizedEmail = email.trim().toLowerCase();
      const existing = await User.exists({ email: normalizedEmail, _id: { $ne: user._id } });
      if (existing) return res.status(409).json({ success: false, message: 'A user with this email already exists' });
      user.email = normalizedEmail;
    }
    if (role !== undefined) {
      if (!allowedRoles.includes(role)) return res.status(400).json({ success: false, message: 'Invalid role' });
      if (user._id.equals(req.user._id) && role !== 'admin') {
        return res.status(400).json({ success: false, message: 'You cannot remove your own admin role' });
      }
      user.userRole = role;
    }
    if (password !== undefined && password !== '') {
      if (typeof password !== 'string' || password.length < 6) return res.status(400).json({ success: false, message: 'Password must be at least 6 characters long' });
      user.password = password;
    }

    await user.save();
    return res.json({ success: true, user: serializeUser(user) });
  } catch (error) {
    if (handleDuplicate(error, res)) return;
    if (error.name === 'ValidationError') return res.status(400).json({ success: false, message: error.message });
    return next(error);
  }
});

router.patch('/:id/block', async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid user id' });
    const { isBlocked, blockedReason } = req.body;
    if (typeof isBlocked !== 'boolean') return res.status(400).json({ success: false, message: 'isBlocked must be a boolean' });
    if (blockedReason !== undefined && typeof blockedReason !== 'string') return res.status(400).json({ success: false, message: 'blockedReason must be a string' });
    if (new mongoose.Types.ObjectId(req.params.id).equals(req.user._id) && isBlocked) {
      return res.status(400).json({ success: false, message: 'You cannot block your own account' });
    }

    const user = await User.findById(req.params.id).select('-password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    user.isBlocked = isBlocked;
    if (blockedReason !== undefined) user.blockedReason = isBlocked && typeof blockedReason === 'string' ? blockedReason.trim() : '';
    else if (!isBlocked) user.blockedReason = '';
    await user.save();

    return res.json({ success: true, user: serializeUser(user), message: isBlocked ? 'User blocked' : 'User unblocked' });
  } catch (error) {
    return next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid user id' });
    if (new mongoose.Types.ObjectId(req.params.id).equals(req.user._id)) {
      return res.status(400).json({ success: false, message: 'You cannot delete your own account' });
    }
    const user = await User.findByIdAndDelete(req.params.id).select('-password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    return res.json({ success: true, message: 'User deleted' });
  } catch (error) {
    return next(error);
  }
});

export default router;










