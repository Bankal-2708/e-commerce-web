import path from 'node:path';
import multer from 'multer';
import cloudinary from './cloudinary.js'; // Apna Cloudinary config import karein

// Local uploads ki jagah ab Cloudinary use hoga, toh fs aur URL imports hata diye hain
const MAX_FILE_SIZE = 5 * 1024 * 1024;

export const validateImageContent = (file) => {
  const bytes = file.buffer;
  const extension = path.extname(file.originalname).toLowerCase();
  if (extension === '.jpg' || extension === '.jpeg') {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (extension === '.png') {
    return bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  if (extension === '.webp') {
    return bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  }
  return false;
};

const ALLOWED_TYPES = new Map([
  ['.jpg', new Set(['image/jpeg', 'image/jpg'])],
  ['.jpeg', new Set(['image/jpeg', 'image/jpg'])],
  ['.png', new Set(['image/png'])],
  ['.webp', new Set(['image/webp'])],
]);

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const allowedMimeTypes = ALLOWED_TYPES.get(extension);
    if (!allowedMimeTypes?.has(file.mimetype.toLowerCase())) {
      const error = new Error('Only JPG, JPEG, PNG, and WEBP images are allowed');
      error.status = 400;
      return cb(error);
    }
    return cb(null, true);
  },
});

// Cloudinary par image upload karne ka helper function
const uploadToCloudinary = (buffer, folder = 'oryanta_products') => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder },
      (error, result) => {
        if (error) reject(error);
        else resolve(result);
      }
    );
    stream.end(buffer);
  });
};

// Ab yeh function local disk ke bajaye Cloudinary par save karega
export const saveProductImages = async (files = []) => {
  const savedFiles = [];

  try {
    for (const file of files) {
      if (!validateImageContent(file)) {
        const error = new Error('Uploaded file content does not match a supported image format');
        error.status = 400;
        throw error;
      }
      
      // Memory buffer ko Cloudinary par upload karein
      const result = await uploadToCloudinary(file.buffer);
      
      savedFiles.push({
        public_id: result.public_id, // Delete karne ke kaam aayega
        urlPath: result.secure_url,  // Yeh URL database mein save hoga
      });
    }
    return savedFiles;
  } catch (error) {
    // Agar upload fail ho jaye, toh jo upload ho chuki hain unhe delete karne ki koshish karein
    console.error("Cloudinary upload failed:", error);
    throw error;
  }
};

// Cloudinary se image delete karne ka function
export const deleteProductImages = async (imageUrls = []) => {
  // Cloudinary URL se public_id nikalne ka logic
  const publicIds = imageUrls.map(url => {
    if (typeof url !== 'string') return null;
    // Example URL: https://res.cloudinary.com/cloud_name/image/upload/v1234567/oryanta_products/filename.jpg
    const match = url.match(/\/v\d+\/(.+)\.\w+$/);
    return match ? match[1] : null;
  }).filter(Boolean);

  const results = await Promise.allSettled(
    publicIds.map(publicId => cloudinary.uploader.destroy(publicId))
  );
  
  for (const result of results) {
    if (result.status === 'rejected') {
      console.warn('Could not remove image from Cloudinary:', result.reason.message);
    }
  }
};

export default upload;