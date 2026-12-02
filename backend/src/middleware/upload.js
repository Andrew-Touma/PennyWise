import multer from 'multer';
import config from '../config/env.js';
import AppError from '../utils/AppError.js';

// Files are held in memory, checked, then written to disk by receiptService
const fileFilter = (req, file, cb) => {
  if (!config.uploads.allowedTypes.includes(file.mimetype)) {
    return cb(new AppError('Only JPEG, PNG or WEBP images are allowed', 415, 'UNSUPPORTED_MEDIA_TYPE'));
  }
  return cb(null, true);
};

// Accepts one file in the multipart field named "file"
export const receiptUpload = multer({
  storage: multer.memoryStorage(),
  fileFilter,
  limits: { fileSize: config.uploads.maxBytes, files: 1 },
}).single('file');
