// Client-side image compression + unsigned Cloudinary upload helper for Cozy Notes.
// Never stores raw base64 blobs in Firestore.

export const MAX_IMAGES_PER_NOTE = 3;
export const MAX_RAW_IMAGE_BYTES = 10 * 1024 * 1024; // 10MB
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_DIMENSION_PX = 1080;
const COMPRESS_QUALITY = 0.78;

function sanitizeEnvValue(value) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/^["']|["']$/g, '').trim();
}

export function getCloudinaryConfig() {
  const cloudName = sanitizeEnvValue(import.meta.env.VITE_CLOUDINARY_CLOUD_NAME);
  const uploadPreset = sanitizeEnvValue(import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET);
  return { cloudName, uploadPreset };
}

function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not decode the selected image.'));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

export async function compressImageToBlob(file) {
  const img = await loadImageElement(file);
  const naturalW = img.naturalWidth || img.width || 1;
  const naturalH = img.naturalHeight || img.height || 1;

  const scale = Math.min(1, MAX_DIMENSION_PX / Math.max(naturalW, naturalH));
  const targetW = Math.max(1, Math.round(naturalW * scale));
  const targetH = Math.max(1, Math.round(naturalH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image compression is not supported in this browser.');
  }
  ctx.drawImage(img, 0, 0, targetW, targetH);

  let blob = await canvasToBlob(canvas, 'image/webp', COMPRESS_QUALITY);
  let ext = 'webp';
  if (!blob || blob.type !== 'image/webp') {
    blob = await canvasToBlob(canvas, 'image/jpeg', COMPRESS_QUALITY);
    ext = 'jpg';
  }
  if (!blob) {
    throw new Error('Failed to compress image.');
  }

  return { blob, width: targetW, height: targetH, ext };
}

export function validateImageFile(file) {
  if (!file) {
    return 'No image file selected.';
  }
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return 'Unsupported format. Please use JPEG, PNG, WebP, or GIF.';
  }
  if (file.size > MAX_RAW_IMAGE_BYTES) {
    return 'Image is too large (max 10MB).';
  }
  return null;
}

export async function uploadNoteImage(file) {
  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const { cloudName, uploadPreset } = getCloudinaryConfig();
  if (!cloudName || !uploadPreset) {
    throw new Error(
      'Image uploads are not configured yet (missing VITE_CLOUDINARY_CLOUD_NAME or VITE_CLOUDINARY_UPLOAD_PRESET).'
    );
  }

  const { blob, width, height, ext } = await compressImageToBlob(file);

  const formData = new FormData();
  formData.append('file', blob, `note-image-${Date.now()}.${ext}`);
  formData.append('upload_preset', uploadPreset);

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`;
  const res = await fetch(endpoint, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    throw new Error('Image upload failed. Please try again.');
  }

  const data = await res.json();
  if (!data?.secure_url) {
    throw new Error('Upload succeeded without returning an image URL.');
  }

  return {
    id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    url: data.secure_url,
    ...(typeof data.public_id === 'string' && data.public_id.trim()
      ? { publicId: data.public_id.trim() }
      : {}),
    width: typeof data.width === 'number' ? data.width : width,
    height: typeof data.height === 'number' ? data.height : height,
  };
}

export function extractPublicIds(images) {
  if (!Array.isArray(images)) return [];
  return images
    .map((img) => (typeof img?.publicId === 'string' ? img.publicId.trim() : ''))
    .filter(Boolean);
}

const DELETE_BATCH_SIZE = 20;

// Fire-and-forget cleanup via /api/delete-image (fails silently so UI flows never break).
export async function deleteCloudinaryImages(publicIds, idToken) {
  const uniqueIds = Array.from(
    new Set(
      (Array.isArray(publicIds) ? publicIds : [])
        .map((id) => (typeof id === 'string' ? id.trim() : ''))
        .filter(Boolean)
    )
  );
  if (uniqueIds.length === 0 || !idToken) return;

  for (let i = 0; i < uniqueIds.length; i += DELETE_BATCH_SIZE) {
    const chunk = uniqueIds.slice(i, i + DELETE_BATCH_SIZE);
    try {
      await fetch('/api/delete-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ publicIds: chunk }),
      });
    } catch (err) {
      if (import.meta.env.DEV) {
        console.warn('[imageUpload] Cleanup request failed:', err);
      }
    }
  }
}
