import jsQR from "jsqr";
import sharp from "sharp";

const JSQR_OPTIONS = { inversionAttempts: "attemptBoth" as const };

async function decodeImageData(data: Buffer, width: number, height: number): Promise<string | null> {
  const imageData = new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength);
  return jsQR(imageData, width, height, JSQR_OPTIONS)?.data ?? null;
}

export async function decodeQrPng(png: Buffer): Promise<string | null> {
  const meta = await sharp(png).metadata();
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;
  if (!width || !height) return null;

  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const raw = await decodeImageData(data, info.width, info.height);
  if (raw) return raw;

  if (height > width) {
    const cropped = await sharp(png)
      .extract({ left: 0, top: 0, width, height: width })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const croppedResult = await decodeImageData(cropped.data, cropped.info.width, cropped.info.height);
    if (croppedResult) return croppedResult;
  }

  const upscaled = await sharp(png)
    .resize(width * 2, height * 2, { kernel: "nearest" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  return decodeImageData(upscaled.data, upscaled.info.width, upscaled.info.height);
}
