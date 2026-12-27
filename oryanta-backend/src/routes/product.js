import express from 'express';
import mongoose from 'mongoose';
import { Product } from '../models/Product.js';
import { protect } from '../middleware/auth.js';
import { sellerOnly } from '../middleware/seller.js';
import { deleteProductImages, saveProductImages, upload } from '../config/uploads.js';

const router = express.Router();
const sellerAuth = [protect, sellerOnly];
const imageUpload = upload.array('images', 6);

const parseList = (value) => (Array.isArray(value)
  ? value
  : typeof value === 'string' ? value.split(',') : [])
  .map((item) => item.trim())
  .filter(Boolean);

const badRequest = (res, message) => res.status(400).json({ success: false, message });
// const serverUrl = () => (process.env.SERVER_URL || `http://localhost:${process.env.PORT || 5000}`).replace(/\/+$/, '');
// const imageUrls = (files) => files.map(({ urlPath }) => `${serverUrl()}${urlPath}`);

const imageUrls = (files) => files.map(({ urlPath }) => urlPath);

// GET / - list active products
router.get('/', async (req, res) => {
  try {
    const products = await Product.find({ isActive: true })
      .populate('seller', 'fullName upiId')
      .sort({ createdAt: -1 });
    return res.status(200).json({ success: true, count: products.length, products });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST / - seller creates a product with 1-6 images
router.post('/', ...sellerAuth, imageUpload, async (req, res) => {
  let savedFiles = [];
  try {
    const { name, description, price, discountPrice, category, sizes, colors, tags, stock } = req.body;
    const parsedSizes = parseList(sizes);
    const parsedTags = parseList(tags);
    const parsedColors = parseList(colors);

    if (!name?.trim() || !description?.trim()) return badRequest(res, 'Name and description are required');
    if (price === undefined || price === '' || !Number.isFinite(Number(price)) || Number(price) < 0) {
      return badRequest(res, 'Price must be a valid non-negative number');
    }
    if (discountPrice !== undefined && discountPrice !== '' && (!Number.isFinite(Number(discountPrice)) || Number(discountPrice) < 0)) {
      return badRequest(res, 'Discount price must be a valid non-negative number');
    }
    if (stock !== undefined && stock !== '' && (!Number.isInteger(Number(stock)) || Number(stock) < 0)) {
      return badRequest(res, 'Stock must be a non-negative whole number');
    }
    if (!parsedSizes.length) return badRequest(res, 'Select at least one size');
    if (parsedTags.length > 10) return badRequest(res, 'A maximum of 10 tags is allowed');
    if (!req.files?.length) return badRequest(res, 'At least 1 image is required');

    savedFiles = await saveProductImages(req.files);
    const product = await Product.create({
      seller: req.user._id,
      name,
      description,
      price: Number(price),
      discountPrice: Number(discountPrice) || 0,
      category,
      sizes: parsedSizes,
      colors: parsedColors,
      tags: parsedTags,
      stock: stock === undefined || stock === '' ? 1 : Number(stock),
      images: imageUrls(savedFiles),
    });

    return res.status(201).json({ success: true, message: 'Product created successfully', product });
  } catch (error) {
    await deleteProductImages(imageUrls(savedFiles));
    console.error('Create product error:', error);
    return res.status(error.status || (error.name === 'ValidationError' ? 400 : 500)).json({
      success: false,
      message: error.status ? error.message : error.message || 'Failed to create product',
    });
  }
});

// GET /seller/me - list the signed-in seller's products
router.get('/seller/me', ...sellerAuth, async (req, res) => {
  try {
    const products = await Product.find({ seller: req.user._id }).sort({ createdAt: -1 });
    return res.status(200).json({ success: true, count: products.length, products });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// GET /:id - get an active product
router.get('/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid product id' });
    }
    const product = await Product.findById(req.params.id).populate('seller', 'fullName email upiId');
    if (!product || !product.isActive) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    return res.status(200).json({ success: true, product });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /:id - update a seller-owned product
router.put('/:id', ...sellerAuth, imageUpload, async (req, res) => {
  let newFiles = [];
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid product id' });
    }
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
    if (product.seller.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to edit this product' });
    }

    const { name, description, price, discountPrice, category, sizes, colors, tags, stock, isActive } = req.body;
    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (description !== undefined) updateData.description = description;
    if (price !== undefined) updateData.price = Number(price);
    if (discountPrice !== undefined) updateData.discountPrice = Number(discountPrice);
    if (category) updateData.category = category;
    if (stock !== undefined) updateData.stock = Number(stock);
    if (isActive !== undefined) {
      if (!['true', 'false', true, false].includes(isActive)) return badRequest(res, 'isActive must be true or false');
      updateData.isActive = isActive === true || isActive === 'true';
    }
    if (sizes !== undefined) updateData.sizes = parseList(sizes);
    if (colors !== undefined) updateData.colors = parseList(colors);
    if (tags !== undefined) {
      updateData.tags = parseList(tags);
      if (updateData.tags.length > 10) return badRequest(res, 'A maximum of 10 tags is allowed');
    }
    if (price !== undefined && (!Number.isFinite(Number(price)) || Number(price) < 0)) return badRequest(res, 'Price must be a valid non-negative number');
    if (discountPrice !== undefined && (!Number.isFinite(Number(discountPrice)) || Number(discountPrice) < 0)) return badRequest(res, 'Discount price must be a valid non-negative number');
    if (stock !== undefined && (!Number.isInteger(Number(stock)) || Number(stock) < 0)) return badRequest(res, 'Stock must be a non-negative whole number');

    if (req.files?.length) {
      newFiles = await saveProductImages(req.files);
      updateData.images = imageUrls(newFiles);
    }

    const updated = await Product.findByIdAndUpdate(req.params.id, updateData, {
      returnDocument: 'after',
      runValidators: true,
    });
    if (newFiles.length) await deleteProductImages(product.images);
    return res.status(200).json({ success: true, message: 'Product updated', product: updated });
  } catch (error) {
    await deleteProductImages(imageUrls(newFiles));
    return res.status(error.status || (error.name === 'ValidationError' ? 400 : 500)).json({
      success: false,
      message: error.message || 'Failed to update product',
    });
  }
});

// DELETE /:id - delete a seller-owned product
router.delete('/:id', ...sellerAuth, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
    if (product.seller.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to delete this product' });
    }

    await Product.findByIdAndDelete(req.params.id);
    await deleteProductImages(product.images);
    return res.status(200).json({ success: true, message: 'Product deleted successfully' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

export default router;

