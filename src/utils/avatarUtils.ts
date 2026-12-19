/**
 * Helper utilities for avatar image processing and URL sanitization.
 */

const MAX_AVATAR_DATA_URL_LENGTH = 100_000;

function renderCroppedAvatar(img: HTMLImageElement, targetSize: number, quality: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas context is unavailable on your device.');
  }

  const minDim = Math.min(img.width, img.height);
  const sx = (img.width - minDim) / 2;
  const sy = (img.height - minDim) / 2;

  ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, targetSize, targetSize);
  return canvas.toDataURL('image/jpeg', quality);
}

export function processAvatarFile(file: File, maxSize: number = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (PNG, JPG, WebP, GIF).'));
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        try {
          const attempts: Array<[number, number]> = [
            [maxSize, 0.85],
            [Math.min(maxSize, 200), 0.74],
            [160, 0.65],
            [128, 0.58],
          ];
          let dataUrl = renderCroppedAvatar(img, attempts[0][0], attempts[0][1]);
          for (let i = 1; i < attempts.length && dataUrl.length > MAX_AVATAR_DATA_URL_LENGTH; i += 1) {
            dataUrl = renderCroppedAvatar(img, attempts[i][0], attempts[i][1]);
          }
          resolve(dataUrl);
        } catch (err) {
          reject(err instanceof Error ? err : new Error('Canvas context is unavailable on your device.'));
        }
      };
      img.onerror = () => reject(new Error('Could not load or decode the selected image.'));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

const DATA_IMAGE_REGEX = /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/;

export function isValidImageUrl(url: string): boolean {
  if (!url) return false;
  const clean = url.trim();
  if (clean.startsWith('https://')) return clean.length <= 500;
  return clean.length <= 120_000 && DATA_IMAGE_REGEX.test(clean);
}
