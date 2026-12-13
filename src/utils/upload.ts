import { v2 as cloudinary } from 'cloudinary'
import { env } from '../config/env'

// Configure Cloudinary
cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key:    env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
  secure:     true,
})

export interface UploadResult {
  url:      string
  urlThumb: string
  publicId: string
}

/**
 * Upload an image buffer to Cloudinary
 * Returns main (1200px) + thumbnail (400px) URLs
 */
export async function uploadImage(
  buffer:  Buffer,
  folder:  string = 'products',
): Promise<UploadResult> {

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type:  'image',
        format:         'webp',
        transformation: [{ width: 1200, crop: 'limit', quality: 85 }],
        eager: [
          { width: 400, crop: 'limit', quality: 80, format: 'webp' }
        ],
        eager_async: false,
      },
      (error, result) => {
        if (error || !result) return reject(error || new Error('Upload failed'))

        const urlThumb = result.eager?.[0]?.secure_url || result.secure_url

        resolve({
          url:      result.secure_url,
          urlThumb,
          publicId: result.public_id,
        })
      }
    )
    stream.end(buffer)
  })
}

/**
 * Delete an image from Cloudinary by publicId
 */
export async function deleteImage(publicId: string): Promise<void> {
  try {
    await cloudinary.uploader.destroy(publicId)
  } catch (err) {
    console.error('Cloudinary delete error:', err)
  }
}

/**
 * Extract publicId from a Cloudinary URL
 */
export function getPublicIdFromUrl(url: string): string {
  // e.g. https://res.cloudinary.com/cloud/image/upload/v123/products/abc.webp
  // → products/abc
  const parts = url.split('/')
  const uploadIdx = parts.indexOf('upload')
  if (uploadIdx === -1) return ''
  // skip version segment (vXXX)
  const afterUpload = parts.slice(uploadIdx + 1)
  const start = afterUpload[0]?.startsWith('v') ? 1 : 0
  return afterUpload.slice(start).join('/').replace(/\.[^.]+$/, '')
}
