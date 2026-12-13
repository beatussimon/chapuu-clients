import { fitReceipt } from './plan.js';

async function decode(file) {
    if (typeof createImageBitmap === 'function') {
        try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); }
        catch { /* Some WebViews decode only through an image element. */ }
    }
    const url = URL.createObjectURL(file);
    try {
        const image = new Image();
        image.src = url;
        await image.decode();
        return image;
    } catch {
        throw new Error('Choose a readable JPG, PNG or WebP image.');
    } finally {
        URL.revokeObjectURL(url);
    }
}

export async function prepareReceipt(file) {
    if (!file?.size || file.size > 20_000_000 || !/^image\/(jpeg|png|webp|heic|heif|avif)$/i.test(file.type)) {
        throw new Error('Choose a photo or screenshot up to 20 MB.');
    }
    const image = await decode(file);
    const canvas = document.createElement('canvas');
    try {
        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) throw new Error('Image processing is unavailable. Try a different browser.');
        let lastSize;
        const result = await fitReceipt(image.naturalWidth || image.width, image.naturalHeight || image.height,
            async (size, quality) => {
                if (lastSize !== size) {
                    canvas.width = size.width;
                    canvas.height = size.height;
                    ctx.fillStyle = '#fff';
                    ctx.fillRect(0, 0, size.width, size.height);
                    ctx.imageSmoothingQuality = 'high';
                    ctx.drawImage(image, 0, 0, size.width, size.height);
                    lastSize = size;
                }
                return new Promise(resolve => canvas.toBlob(resolve, quality === 1 ? 'image/png' : 'image/jpeg', quality));
            }, undefined, file.type === 'image/png');
        const ext = result.type === 'image/png' ? 'png' : 'jpg';
        return new File([result], 'receipt.' + ext, { type: result.type, lastModified: 0 });
    } finally {
        canvas.width = canvas.height = 0;
        image.close?.();
    }
}
