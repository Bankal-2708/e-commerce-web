import express from 'express';
import mongoose from 'mongoose';
import { Product } from '../models/Product.js';
import { User } from '../models/User.js';
import { protect } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/admin.js';
import { deleteProductImages } from '../config/uploads.js';

const router = express.Router();
router.use(protect, requireAdmin);

const validId = (id) => mongoose.isValidObjectId(id);
const serializeProduct = (product) => ({
  _id: product._id,
  id: product._id,
  seller: product.seller,
  name: product.name,
  description: product.description || '',
  category: product.category || '',
  price: product.price,
  discountPrice: product.discountPrice || 0,
  stock: product.stock ?? 0,
  sizes: product.sizes || [],
  colors: product.colors || [],
  images: product.images || [],
  tags: product.tags || [],
  isActive: product.isActive !== false,
  createdAt: product.createdAt,
  updatedAt: product.updatedAt,
});

router.get('/', async (req, res, next) => {
  try {
    const sellers = await User.find({ userRole: 'seller' })
      .select('-password')
      .sort({ createdAt: -1 });
    const sellerIds = sellers.map((seller) => seller._id);
    const products = sellerIds.length
      ? await Product.find({ seller: { $in: sellerIds } }).sort({ createdAt: -1 })
      : [];

    const productsBySeller = new Map(sellerIds.map((id) => [id.toString(), []]));
    for (const product of products) {
      const key = product.seller.toString();
      if (productsBySeller.has(key)) productsBySeller.get(key).push(product);
    }

    let totalProducts = 0;
    let lowStockSellers = 0;
    let emptySellers = 0;
    const result = sellers.map((seller) => {
      const sellerProducts = productsBySeller.get(seller._id.toString()) || [];
      const activeProducts = sellerProducts.filter((product) => product.isActive !== false).length;
      const inactiveProducts = sellerProducts.length - activeProducts;
      const lowStockCount = sellerProducts.filter((product) => product.stock > 0 && product.stock <= 5).length;
      const outOfStockCount = sellerProducts.filter((product) => product.stock === 0).length;
      const inventoryValue = sellerProducts.reduce((sum, product) => {
        const unitPrice = product.discountPrice || product.price || 0;
        return sum + unitPrice * (product.stock || 0);
      }, 0);
      totalProducts += sellerProducts.length;
      if (lowStockCount > 0 || outOfStockCount > 0) lowStockSellers += 1;
      if (sellerProducts.length === 0) emptySellers += 1;

      return {
        _id: seller._id,
        id: seller._id,
        name: seller.fullName,
        email: seller.email,
        isBlocked: Boolean(seller.isBlocked),
        blockedReason: seller.blockedReason || '',
        createdAt: seller.createdAt,
        stats: {
          totalProducts: sellerProducts.length,
          activeProducts,
          inactiveProducts,
          lowStockCount,
          outOfStockCount,
          inventoryValue,
        },
        products: sellerProducts.map(serializeProduct),
      };
    });

    return res.json({
      success: true,
      sellers: result,
      summary: {
        totalSellers: sellers.length,
        activeSellers: sellers.filter((seller) => !seller.isBlocked).length,
        blockedSellers: sellers.filter((seller) => Boolean(seller.isBlocked)).length,
        totalProducts,
        lowStockSellers,
        emptySellers,
      },
    });
  } catch (error) {
    return next(error);
  }
});

router.patch('/:sellerId/block', async (req, res, next) => {
  try {
    const { sellerId } = req.params;
    const { isBlocked, blockedReason, hideActiveProducts = false } = req.body;
    if (!validId(sellerId)) return res.status(400).json({ success: false, message: 'Invalid seller id' });
    if (typeof isBlocked !== 'boolean') return res.status(400).json({ success: false, message: 'isBlocked must be a boolean' });
    if (blockedReason !== undefined && typeof blockedReason !== 'string') return res.status(400).json({ success: false, message: 'blockedReason must be a string' });
    if (typeof hideActiveProducts !== 'boolean') return res.status(400).json({ success: false, message: 'hideActiveProducts must be a boolean' });

    const seller = await User.findOne({ _id: sellerId, userRole: 'seller' }).select('-password');
    if (!seller) return res.status(404).json({ success: false, message: 'Seller not found' });
    seller.isBlocked = isBlocked;
    seller.blockedReason = isBlocked ? (blockedReason?.trim() || '') : '';
    await seller.save();

    let hiddenProductsCount = 0;
    if (isBlocked && hideActiveProducts) {
      const update = await Product.updateMany(
        { seller: seller._id, isActive: true },
        { $set: { isActive: false } }
      );
      hiddenProductsCount = update.modifiedCount ?? update.nModified ?? 0;
    }

    return res.json({
      success: true,
      seller: {
        _id: seller._id,
        id: seller._id,
        name: seller.fullName,
        email: seller.email,
        isBlocked: seller.isBlocked,
        blockedReason: seller.blockedReason,
      },
      hiddenProductsCount,
      message: isBlocked ? 'Seller blocked' : 'Seller unblocked',
    });
  } catch (error) {
    return next(error);
  }
});

router.patch('/products/:productId/toggle-active', async (req, res, next) => {
  try {
    const { productId } = req.params;
    const { isActive } = req.body;
    if (!validId(productId)) return res.status(400).json({ success: false, message: 'Invalid product id' });
    if (isActive !== undefined && typeof isActive !== 'boolean') {
      return res.status(400).json({ success: false, message: 'isActive must be a boolean' });
    }

    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
    product.isActive = isActive === undefined ? !product.isActive : isActive;
    await product.save();
    return res.json({ success: true, product: serializeProduct(product) });
  } catch (error) {
    return next(error);
  }
});

router.delete('/products/:productId', async (req, res, next) => {
  try {
    const { productId } = req.params;
    if (!validId(productId)) return res.status(400).json({ success: false, message: 'Invalid product id' });
    const product = await Product.findByIdAndDelete(productId);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
    return res.json({ success: true, deletedId: product._id });
  } catch (error) {
    return next(error);
  }
});

export default router;

