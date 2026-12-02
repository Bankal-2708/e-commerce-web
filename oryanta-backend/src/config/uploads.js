import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { fileURLToPath } from 'node:url';

export const UPLOADS_DIRECTORY = fileURLToPath(new URL('../../uploads/', import.meta.url));
export const PRODUCT_UPLOAD_DIRECTORY = path.join(UPLOADS_DIRECTORY, 'products');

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

export const saveProductImages = async (files = []) => {
  await fs.mkdir(PRODUCT_UPLOAD_DIRECTORY, { recursive: true });
  const savedFiles = [];

  try {
    for (const file of files) {
      if (!validateImageContent(file)) {
        const error = new Error('Uploaded file content does not match a supported image format');
        error.status = 400;
        throw error;
      }
      const extension = path.extname(file.originalname).toLowerCase();
      const filename = `${randomUUID()}${extension}`;
      const filePath = path.join(PRODUCT_UPLOAD_DIRECTORY, filename);
      try {
        await fs.writeFile(filePath, file.buffer, { flag: 'wx' });
      } catch (error) {
        await fs.rm(filePath, { force: true }).catch(() => {});
        throw error;
      }
      savedFiles.push({
        filePath,
        urlPath: `/uploads/products/${filename}`,
      });
    }
    return savedFiles;
  } catch (error) {
    await Promise.allSettled(savedFiles.map(({ filePath }) => fs.rm(filePath, { force: true })));
    throw error;
  }
};

export const localProductImagePath = (imageUrl) => {
  if (typeof imageUrl !== 'string') return null;

  let pathname;
  try {
    pathname = new URL(imageUrl, 'http://localhost').pathname;
  } catch {
    return null;
  }

  const prefix = '/uploads/products/';
  if (!pathname.startsWith(prefix)) return null;

  let filename;
  try {
    filename = decodeURIComponent(pathname.slice(prefix.length));
  } catch {
    return null;
  }
  if (!filename || path.basename(filename) !== filename) return null;

  const filePath = path.resolve(PRODUCT_UPLOAD_DIRECTORY, filename);
  return path.dirname(filePath) === PRODUCT_UPLOAD_DIRECTORY ? filePath : null;
};


const IMAGE_MIME_TYPES = new Map([
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.webp', 'image/webp'],
]);

export const readLocalProductImage = async (imageUrl) => {
  const filePath = localProductImagePath(imageUrl);
  if (!filePath) throw new Error('Product image is not a local upload');
  const mimeType = IMAGE_MIME_TYPES.get(path.extname(filePath).toLowerCase());
  if (!mimeType) throw new Error('Product image format is unsupported');
  const buffer = await fs.readFile(filePath);
  if (!validateImageContent({ buffer, originalname: filePath })) throw new Error('Product image contents are invalid');
  return { buffer, mimeType };
};
export const deleteProductImages = async (imageUrls = []) => {
  const filePaths = imageUrls.map(localProductImagePath).filter(Boolean);
  const results = await Promise.allSettled(filePaths.map((filePath) => fs.rm(filePath, { force: true })));
  for (const result of results) {
    if (result.status === 'rejected') {
      console.warn('Could not remove a local product image:', result.reason.message);
    }
  }
};

export default upload;
