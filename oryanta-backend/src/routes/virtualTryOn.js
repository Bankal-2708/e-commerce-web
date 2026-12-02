import express from 'express';
import mongoose from 'mongoose';
import { Product } from '../models/Product.js';
import { protect } from '../middleware/auth.js';
import { assertGenerationEnabled, VirtualTryOnError } from '../config/gemini.js';
import { uploadPersonImage } from '../config/virtualTryOnUpload.js';
import { readLocalProductImage, validateImageContent } from '../config/uploads.js';
import { generateVirtualTryOn } from '../services/virtualTryOn/virtualTryOnService.js';

const router = express.Router();

const customerOnly = (req, res, next) => {
  if (req.user?.userRole !== 'customer') {
    return res.status(403).json({ success: false, code: 'CUSTOMER_ONLY', message: 'Virtual Try-On is available to customer accounts only.' });
  }
  return next();
};

const requireConfiguredPaidProvider = (req, res, next) => {
  try {
    assertGenerationEnabled();
    return next();
  } catch (error) {
    return res.status(error.status || 500).json({ success: false, code: error.code || 'AI_NOT_AVAILABLE', message: error.message });
  }
};

router.post('/generate', protect, customerOnly, requireConfiguredPaidProvider, uploadPersonImage, async (req, res) => {
  let productImage;
  try {
    const { productId, productImageIndex = '0' } = req.body;
    if (!req.file) {
      return res.status(400).json({ success: false, code: 'PERSON_IMAGE_REQUIRED', message: 'Upload a personal photograph to continue.' });
    }
    if (!validateImageContent(req.file)) {
      return res.status(400).json({ success: false, code: 'INVALID_PERSON_IMAGE', message: 'The uploaded file is not a valid JPG, JPEG, PNG, or WEBP image.' });
    }
    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({ success: false, code: 'INVALID_PRODUCT_ID', message: 'Select a valid product to try on.' });
    }

    const product = await Product.findById(productId);
    if (!product || !product.isActive) {
      return res.status(404).json({ success: false, code: 'PRODUCT_NOT_FOUND', message: 'This product is no longer available.' });
    }
    const imageIndex = Number(productImageIndex);
    if (!Number.isInteger(imageIndex) || imageIndex < 0 || imageIndex >= product.images.length) {
      return res.status(400).json({ success: false, code: 'INVALID_PRODUCT_IMAGE', message: 'Select an image that belongs to this product.' });
    }

    try {
      productImage = await readLocalProductImage(product.images[imageIndex]);
    } catch {
      throw new VirtualTryOnError(422, 'PRODUCT_IMAGE_UNAVAILABLE', 'The selected product image is not available for virtual try-on.');
    }

    const generated = await generateVirtualTryOn({
      personImage: { buffer: req.file.buffer, mimeType: req.file.mimetype },
      productImage,
    });
    if (!generated?.imageBase64 || !generated.mimeType?.startsWith('image/')) {
      throw new VirtualTryOnError(502, 'AI_IMAGE_MISSING', 'No generated image was returned. Please try again.');
    }

    return res.status(200).json({
      success: true,
      message: 'AI-generated preview. Garment fit and identity details may not be exact.',
      imageDataUrl: `data:${generated.mimeType};base64,${generated.imageBase64}`,
      model: generated.model,
    });
  } catch (error) {
    const status = error.status || 500;
    if (status >= 500) console.error('Virtual try-on provider error:', error.code || error.name || 'unknown');
    return res.status(status).json({
      success: false,
      code: error.code || 'VIRTUAL_TRY_ON_FAILED',
      message: status >= 500 && !error.code ? 'Virtual try-on is temporarily unavailable.' : error.message,
    });
  } finally {
    if (req.file?.buffer) req.file.buffer.fill(0);
    if (productImage?.buffer) productImage.buffer.fill(0);
  }
});

export default router;