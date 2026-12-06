import path from 'node:path';
import multer from 'multer';

const MAX_PERSON_IMAGE_SIZE = 8 * 1024 * 1024;
const ALLOWED_TYPES = new Map([
  ['.jpg', new Set(['image/jpeg', 'image/jpg'])],
  ['.jpeg', new Set(['image/jpeg', 'image/jpg'])],
  ['.png', new Set(['image/png'])],
  ['.webp', new Set(['image/webp'])],
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PERSON_IMAGE_SIZE },
  fileFilter: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_TYPES.get(extension)?.has(file.mimetype.toLowerCase())) {
      const error = new Error('Upload a JPG, JPEG, PNG, or WEBP photograph.');
      error.status = 400;
      return cb(error);
    }
    return cb(null, true);
  },
});

export const uploadPersonImage = upload.single('personImage');
export const MAX_PERSON_IMAGE_SIZE_BYTES = MAX_PERSON_IMAGE_SIZE;