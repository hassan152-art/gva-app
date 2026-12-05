import multer from 'multer';
import env from '../config.js';
import { uploadToCloudious } from '../services/cloudiousUploadService.js';

const isAllowedType = (type) => /^image\/(png|jpe?g|webp|heic|heif)$/i.test(type) || type === 'application/pdf';

/**
 * One image / PDF in memory (slips, complaint screenshots).
 * Accepts a normal multipart upload, or — for phones whose multipart upload
 * fails — a JSON body with `<field>Base64`, `<field>Name` and `<field>Type`.
 */
export const singleFile = (field) => {
  const parse = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: env.maxUploadMb * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      const ok = isAllowedType(file.mimetype);
      cb(ok ? null : Object.assign(new Error('Attach a photo (JPG/PNG) or a PDF'), { status: 422 }), ok);
    },
  }).single(field);

  return (req, res, next) =>
    parse(req, res, (err) => {
      if (err) return next(err);
      const b64 = !req.file && req.body?.[`${field}Base64`];
      if (b64) {
        const mimetype = String(req.body[`${field}Type`] || 'image/jpeg').toLowerCase();
        if (!isAllowedType(mimetype)) return next(Object.assign(new Error('Attach a photo (JPG/PNG) or a PDF'), { status: 422 }));
        const buffer = Buffer.from(String(b64).replace(/^data:[^,]*,/, ''), 'base64');
        if (buffer.length > env.maxUploadMb * 1024 * 1024) return next(Object.assign(new Error('File too large'), { code: 'LIMIT_FILE_SIZE' }));
        req.file = { fieldname: field, originalname: String(req.body[`${field}Name`] || 'upload'), mimetype, size: buffer.length, buffer };
      }
      if (req.body) for (const k of ['Base64', 'Name', 'Type']) delete req.body[`${field}${k}`];
      next();
    });
};

/** Upload the request's file (if any) to Drive and return its URL. */
export async function storeUpload(req) {
  if (!req.file?.buffer?.length) return null;
  const up = await uploadToCloudious({
    buffer: req.file.buffer,
    originalname: req.file.originalname,
    mimetype: req.file.mimetype,
  });
  return up.path;
}
