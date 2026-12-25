import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import { authorize } from './authMiddleware.js';
import { ApiError, asyncHandler } from './errors.js';

export const docsRouter = Router();

const here = path.dirname(fileURLToPath(import.meta.url));
const DOC_FILES = {
  'openapi.pdf': path.join(here, '..', 'openapi', 'openapi.pdf'),
  'panduan-cms.pdf': path.join(here, '..', 'openapi', 'panduan-cms.pdf')
};

docsRouter.get('/docs/:file', authorize('docs.read'), asyncHandler(async (req, res) => {
  const filePath = DOC_FILES[req.params.file];
  if (!filePath || !fs.existsSync(filePath)) {
    throw new ApiError('NOT_FOUND', 'Dokumen tidak ditemukan', 404);
  }
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Disposition', `attachment; filename="${req.params.file}"`);
  fs.createReadStream(filePath).pipe(res);
}));
