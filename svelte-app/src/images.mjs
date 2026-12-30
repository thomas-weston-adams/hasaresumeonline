// Photos are shown from docs/images/web/, which the build fills with small WebP
// copies of the originals in docs/images/ (see scripts/web-images.mjs).
export const slug = (file) => file.replace(/\.[^.]+$/, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();
export const photo = (file) => `./images/web/${slug(file)}.webp`;
export const thumb = (file) => `./images/web/${slug(file)}-s.webp`;
