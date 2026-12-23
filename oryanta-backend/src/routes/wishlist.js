import express from 'express';
import mongoose from 'mongoose';
import { protect } from '../middleware/auth.js';
import { Product } from '../models/Product.js';
import { Wishlist } from '../models/Wishlist.js';

const router = express.Router();
const customerOnly = (req, res, next) => req.user?.userRole === 'customer'
  ? next()
  : res.status(403).json({ success: false, code: 'CUSTOMER_ONLY', message: 'Wishlist is available to customer accounts only.' });

router.use(protect, customerOnly);

const productIdIsValid = (id) => mongoose.isValidObjectId(id);
const getItems = async (userId) => {
  const wishlist = await Wishlist.findOne({ user: userId });
  if (!wishlist?.items?.length) return [];
  const products = await Product.find({ _id: { $in: wishlist.items.map((item) => item.product) } });
  const byId = new Map(products.map((product) => [String(product._id), product]));
  return wishlist.items.map((item) => {
    const productId = String(item.product);
    const product = byId.get(productId) || null;
    return {
      product,
      productId,
      addedAt: item.addedAt,
      selectedColor: item.selectedColor || '',
      selectedSize: item.selectedSize || '',
      isUnavailable: !product || !product.isActive || Number(product.stock) <= 0,
    };
  });
};
const getOrCreate = async (userId) => {
  try {
    return await Wishlist.findOneAndUpdate(
      { user: userId },
      { $setOnInsert: { user: userId, items: [] } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
  } catch (error) {
    if (error.code === 11000) return Wishlist.findOne({ user: userId });
    throw error;
  }
};
const validateProduct = async (res, productId) => {
  if (!productIdIsValid(productId)) {
    res.status(400).json({ success: false, code: 'INVALID_PRODUCT_ID', message: 'A valid productId is required.' });
    return null;
  }
  const product = await Product.findById(productId).select('_id');
  if (!product) {
    res.status(404).json({ success: false, code: 'PRODUCT_NOT_FOUND', message: 'Product not found.' });
    return null;
  }
  return product;
};

router.get('/', async (req, res, next) => {
  try {
    return res.json({ success: true, items: await getItems(req.user._id) });
  } catch (error) { return next(error); }
});

router.post('/toggle', async (req, res, next) => {
  try {
    const { productId, selectedColor, selectedSize } = req.body || {};
    const product = await validateProduct(res, productId);
    if (!product) return;
    const wishlist = await getOrCreate(req.user._id);
    const exists = wishlist.items.some((item) => String(item.product) === String(product._id));
    if (exists) {
      await Wishlist.updateOne({ _id: wishlist._id }, { $pull: { items: { product: product._id } } });
    } else {
      await Wishlist.updateOne(
        { _id: wishlist._id, 'items.product': { $ne: product._id } },
        { $push: { items: { product: product._id, selectedColor, selectedSize, addedAt: new Date() } } },
      );
    }
    return res.json({ success: true, wishlisted: !exists, items: await getItems(req.user._id) });
  } catch (error) { return next(error); }
});

router.post('/items', async (req, res, next) => {
  try {
    const { productId, selectedColor, selectedSize } = req.body || {};
    const product = await validateProduct(res, productId);
    if (!product) return;
    const wishlist = await getOrCreate(req.user._id);
    await Wishlist.updateOne(
      { _id: wishlist._id, 'items.product': { $ne: product._id } },
      { $push: { items: { product: product._id, selectedColor, selectedSize, addedAt: new Date() } } },
    );
    return res.json({ success: true, items: await getItems(req.user._id) });
  } catch (error) { return next(error); }
});

router.delete('/items/:productId', async (req, res, next) => {
  try {
    const { productId } = req.params;
    if (!productIdIsValid(productId)) {
      return res.status(400).json({ success: false, code: 'INVALID_PRODUCT_ID', message: 'A valid productId is required.' });
    }
    await Wishlist.updateOne({ user: req.user._id }, { $pull: { items: { product: productId } } });
    return res.json({ success: true, items: await getItems(req.user._id) });
  } catch (error) { return next(error); }
});

router.post('/sync', async (req, res, next) => {
  try {
    const { productIds } = req.body || {};
    if (!Array.isArray(productIds) || productIds.length > 200 || productIds.some((id) => !productIdIsValid(id))) {
      return res.status(400).json({ success: false, code: 'INVALID_PRODUCT_IDS', message: 'productIds must be an array of valid product IDs (up to 200).' });
    }
    const validProducts = await Product.find({ _id: { $in: productIds } }).select('_id');
    const wishlist = await getOrCreate(req.user._id);
    for (const product of validProducts) {
      await Wishlist.updateOne(
        { _id: wishlist._id, 'items.product': { $ne: product._id } },
        { $push: { items: { product: product._id, addedAt: new Date() } } },
      );
    }
    return res.json({ success: true, items: await getItems(req.user._id) });
  } catch (error) { return next(error); }
});

export default router;
