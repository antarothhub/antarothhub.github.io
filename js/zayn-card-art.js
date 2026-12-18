export const artLimit = 32 * 1024;
export const artTotalLimit = 144 * 1024;
export const cardRatio = 3 / 4;
const legacyLimit = 6 * 1024;
const formats = new Set(['image/jpeg', 'image/png', 'image/webp']);
const imageURL = /^data:image\/(jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/;
const modes = ['illustration', 'full'];
const textBytes = new TextEncoder();

export function readCardArt(art) {
  return typeof art === 'string' ? { mode: 'illustration', url: art } : art;
}

export function cardArtBytes(art) {
  const url = readCardArt(art).url;
  const payload = url.length - url.indexOf(',') - 1;
  return payload * 3 / 4 - (url.endsWith('==') ? 2 : url.endsWith('=') ? 1 : 0);
}

export function isCardArt(art) {
  const value = readCardArt(art);
  if (!value || !modes.includes(value.mode) || typeof value.url !== 'string' || value.url.length > 44_000) return false;
  const parts = imageURL.exec(value.url);
  if (!parts || parts[2].length % 4 !== 0) return false;
  const bytes = atob(parts[2]);
  if (typeof art === 'string' && (parts[1] !== 'jpeg' || bytes.length > legacyLimit)) return false;
  if (bytes.length > artLimit) return false;
  if (parts[1] === 'jpeg') return bytes.startsWith('\xff\xd8\xff') && bytes.endsWith('\xff\xd9');
  return bytes.startsWith('RIFF') && bytes.slice(8, 12) === 'WEBP' &&
    (bytes.charCodeAt(4) + bytes.charCodeAt(5) * 256 + bytes.charCodeAt(6) * 65_536 +
      bytes.charCodeAt(7) * 16_777_216) === bytes.length - 8;
}

export function totalCardArtBytes(collection) {
  return Object.values(collection).reduce((sum, art) => sum + cardArtBytes(art), 0);
}

export function availableCardArtBytes(sheet, id, mode) {
  const otherArt = { ...sheet.cardArt };
  delete otherArt[id];
  const bytesWithoutImage = textBytes.encode(JSON.stringify({
    ...sheet, cardArt: { ...otherArt, [id]: { mode, url: 'data:image/webp;base64,' } },
  })).byteLength;
  const documentRoom = Math.floor((256 * 1024 - bytesWithoutImage) / 4) * 3;
  return Math.max(0, Math.min(artLimit, artTotalLimit - totalCardArtBytes(otherArt), documentRoom));
}

export async function openCardArt(file) {
  if (!formats.has(file.type) || file.size > 8 * 1024 * 1024) {
    throw new Error('Selecione uma imagem JPEG, PNG ou WebP de até 8 MiB.');
  }
  let bitmap;
  try { bitmap = await createImageBitmap(file); }
  catch { throw new Error('Não foi possível abrir essa imagem.'); }
  if (bitmap.width * bitmap.height > 24_000_000) {
    bitmap.close();
    throw new Error('A imagem excede 24 megapixels.');
  }
  return bitmap;
}

export function cardArtPlacement(source, width, height, { mode, zoom, x, y }) {
  const full = mode === 'full';
  const fit = full ? Math.min : Math.max;
  const scale = fit(width / source.width, height / source.height) * zoom;
  const imageWidth = source.width * scale;
  const imageHeight = source.height * scale;
  const left = (width - imageWidth) / 2 + Math.abs(width - imageWidth) * x / 200;
  const top = (height - imageHeight) / 2 + Math.abs(height - imageHeight) * y / 200;
  return { left, top, width: imageWidth, height: imageHeight };
}

export function paintCardArt(canvas, source, controls) {
  const { width, height } = canvas;
  const context = canvas.getContext('2d');
  context.fillStyle = controls.mode === 'full' ? '#21162a' : '#eadbc3';
  context.fillRect(0, 0, width, height);
  const placement = cardArtPlacement(source, width, height, controls);
  context.drawImage(source, placement.left, placement.top, placement.width, placement.height);
}

export function encodeCardArt(bitmap, controls, limit) {
  const canvas = document.createElement('canvas');
  // Evita ampliar o raster de origem na exportação.
  const placement = cardArtPlacement(bitmap, 480, 640, controls);
  const nativeHeight = Math.min(640, 640 * bitmap.width / placement.width);
  const sizes = [640, 512, 400, 320, 256, 192].filter(height => height <= nativeHeight);
  sizes.unshift(Math.floor(nativeHeight / 4) * 4);
  for (const height of new Set(sizes.filter(height => height >= 4))) {
    canvas.width = height * cardRatio;
    canvas.height = height;
    paintCardArt(canvas, bitmap, controls);
    for (const quality of [.92, .84, .76]) {
      for (const type of ['image/webp', 'image/jpeg']) {
        const result = { mode: controls.mode, url: canvas.toDataURL(type, quality) };
        if (isCardArt(result) && cardArtBytes(result) <= limit) return result;
      }
    }
  }
  throw new Error('A imagem não cabe no espaço disponível com a qualidade mínima. Libere espaço ou escolha outro arquivo.');
}
