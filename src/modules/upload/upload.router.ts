import { Router }       from 'express'
import multer           from 'multer'
import { requireAdmin } from '../../middleware/adminAuth'
import { uploadImage, deleteImage }  from '../../utils/upload'
import { ok }           from '../../utils/response'
import { AppError }     from '../../utils/AppError'

export const uploadRouter = Router()

const storage = multer.memoryStorage()
const upload  = multer({
  storage,
  limits:    { fileSize: 10 * 1024 * 1024 },   // 10 MB
  fileFilter: (_, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      return cb(new Error('الملف يجب أن يكون صورة') as any, false)
    }
    cb(null, true)
  },
})

// POST /api/admin/upload/image
// Body: multipart — field "image", optional field "folder"
uploadRouter.post('/image', requireAdmin(), upload.single('image'), async (req, res, next) => {
  try {
    if (!req.file) throw new AppError(400, 'VALIDATION', 'الصورة مطلوبة')
    const folder = (req.body.folder as string) || 'products'
    const result = await uploadImage(req.file.buffer, folder)
    res.status(201).json({ success: true, data: result })
  } catch (e) { next(e) }
})

// POST /api/admin/upload/images  (multiple — max 10)
uploadRouter.post('/images', requireAdmin(), upload.array('images', 10), async (req, res, next) => {
  try {
    const files = req.files as Express.Multer.File[]
    if (!files || files.length === 0) throw new AppError(400, 'VALIDATION', 'الصور مطلوبة')
    const folder  = (req.body.folder as string) || 'products'
    const results = await Promise.all(files.map(f => uploadImage(f.buffer, folder)))
    res.status(201).json({ success: true, data: results })
  } catch (e) { next(e) }
})

// DELETE /api/admin/upload/image
// Body: { publicId }
uploadRouter.delete('/image', requireAdmin(), async (req, res, next) => {
  try {
    const { publicId } = req.body
    if (!publicId) throw new AppError(400, 'VALIDATION', 'publicId مطلوب')
    await deleteImage(publicId)
    res.status(204).end()
  } catch (e) { next(e) }
})
