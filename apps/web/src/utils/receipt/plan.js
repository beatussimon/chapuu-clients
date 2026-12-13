// Decimal bytes, aligned with config.receipts.MAX_RECEIPT_BYTES.
export const LIMIT = 300_000;
export const TARGET = 200_000;
export const RETAKE = 'Use a clearer screenshot or crop out the background. Keep the amount, date and reference visible.';

export function dimensions(width, height) {
    if (![width, height].every(n => Number.isInteger(n) && n > 0)
        || width * height > 25_000_000 || Math.max(width, height) > 16000) {
        throw new Error('Choose a screenshot or a photo up to 25 megapixels.');
    }
    const long = Math.max(width, height);
    const short = Math.min(width, height);
    if (short < 240 || long < 360) throw new Error(RETAKE);
    // Preserve the entire receipt. Keep tall screenshots wide enough for small text.
    const min = Math.min(long, Math.max(1100, Math.ceil(long * Math.min(short, 640) / short)));
    const first = Math.min(long, Math.max(1600, min));
    if (first > 4096) throw new Error(RETAKE);
    const sizes = [...new Set([first, Math.max(min, Math.round(first * 0.88)),
        Math.max(min, Math.round(first * 0.77)), min])];
    return sizes.map(edge => ({
        width: Math.round(width * edge / long),
        height: Math.round(height * edge / long),
    }));
}

// Each render starts at the original resolution. Never recompress a prior JPEG.
// Prefer lossless text or high quality, retaining a readable 200–300 KB fallback.
export async function fitReceipt(width, height, encode, discard = () => {}, lossless = false) {
    const sizes = dimensions(width, height);
    let spare;
    try {
        for (const [index, size] of sizes.entries()) {
            const qualities = index === 0 && lossless ? [1, 0.92, 0.84, 0.75] : [0.92, 0.84, 0.75];
            for (const quality of qualities) {
                const candidate = await encode(size, quality);
                if (!candidate || !Number.isSafeInteger(candidate.size) || candidate.size < 1) {
                    if (candidate) discard(candidate);
                    throw new Error('Could not prepare the receipt. Choose another image.');
                }
                if (candidate.size <= TARGET) {
                    if (spare) discard(spare);
                    return candidate;
                }
                if (!spare && candidate.size <= LIMIT) spare = candidate;
                else discard(candidate);
            }
        }
        if (spare) return spare;
        throw new Error(RETAKE);
    } catch (error) {
        if (spare) discard(spare);
        throw error;
    }
}
