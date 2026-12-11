import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { readProductFile } from "@/modules/catalog/image-service";
import { readHomeImage } from "@/modules/merchandising/home-images";
import { errorResponse } from "@/server/api-error";

const CACHE_LIMIT = 48;
const cutoutCache = new Map<string, Buffer>();

function rememberCutout(key: string, value: Buffer) {
  if (cutoutCache.has(key)) cutoutCache.delete(key);
  cutoutCache.set(key, value);
  if (cutoutCache.size > CACHE_LIMIT) {
    const oldest = cutoutCache.keys().next().value;
    if (oldest) cutoutCache.delete(oldest);
  }
}

function floodFillRemoveBg(
  src: Buffer,
  width: number,
  height: number,
  channels: number,
  strictOnly: boolean,
): { out: Buffer; opaqueRatio: number } {
  const data = Buffer.from(src);
  const total = width * height;
  const visited = new Uint8Array(total);
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  // Estimate border background color from the 4 corners
  const corners = [0, width - 1, (height - 1) * width, total - 1];
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  for (const c of corners) {
    const o = c * channels;
    sumR += data[o];
    sumG += data[o + 1];
    sumB += data[o + 2];
  }
  const bgR = sumR / 4;
  const bgG = sumG / 4;
  const bgB = sumB / 4;
  const bgLum = (bgR + bgG + bgB) / 3;
  const bgNeutral =
    Math.max(Math.abs(bgR - bgG), Math.abs(bgG - bgB), Math.abs(bgR - bgB)) <= 22 && bgLum >= 205;

  const isBackgroundPixel = (idx: number) => {
    const o = idx * channels;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    const lum = (r + g + b) / 3;
    const maxDiff = Math.max(Math.abs(r - g), Math.abs(g - b), Math.abs(r - b));
    if (strictOnly) {
      return lum >= 244 && maxDiff <= 10;
    }
    if (bgNeutral) {
      const distToCorner = Math.max(Math.abs(r - bgR), Math.abs(g - bgG), Math.abs(b - bgB));
      if (distToCorner <= 18 && maxDiff <= 20) return true;
    }
    return (lum >= 224 && maxDiff <= 20) || (lum >= 210 && maxDiff <= 11);
  };

  const pushIfBg = (x: number, y: number) => {
    const idx = y * width + x;
    if (visited[idx]) return;
    visited[idx] = 1;
    if (isBackgroundPixel(idx)) {
      isBg[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < width; x++) {
    pushIfBg(x, 0);
    pushIfBg(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    pushIfBg(0, y);
    pushIfBg(width - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;
    if (x > 0) pushIfBg(x - 1, y);
    if (x + 1 < width) pushIfBg(x + 1, y);
    if (y > 0) pushIfBg(x, y - 1);
    if (y + 1 < height) pushIfBg(x, y + 1);
  }

  let opaqueCount = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const o = idx * channels;
      if (isBg[idx]) {
        data[o + 3] = 0;
        continue;
      }
      opaqueCount++;
      const dist1 =
        (x > 0 && isBg[idx - 1]) ||
        (x + 1 < width && isBg[idx + 1]) ||
        (y > 0 && isBg[idx - width]) ||
        (y + 1 < height && isBg[idx + width]);
      const dist2 =
        !dist1 &&
        ((x > 1 && isBg[idx - 2]) ||
          (x + 2 < width && isBg[idx + 2]) ||
          (y > 1 && isBg[idx - width * 2]) ||
          (y + 2 < height && isBg[idx + width * 2]));

      if (dist1 || dist2) {
        const lum = (data[o] + data[o + 1] + data[o + 2]) / 3;
        if (lum > 190) {
          const base = dist1 ? (238 - lum) / 52 : (246 - lum) / 44;
          const factor = Math.max(dist1 ? 0.1 : 0.5, Math.min(1, base));
          data[o + 3] = Math.round(data[o + 3] * factor);
        }
      }
    }
  }

  return { out: data, opaqueRatio: opaqueCount / total };
}

async function buildTransparentCutout(inputBytes: Buffer): Promise<Buffer> {
  const { data, info } = await sharp(inputBytes, { limitInputPixels: 40_000_000 })
    .rotate()
    .resize({ width: 920, height: 920, fit: "inside", withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height, channels } = info;
  const corners = [0, width - 1, (height - 1) * width, width * height - 1];
  const alreadyTransparent = corners.some((idx) => data[idx * channels + 3] < 210);

  let working: Buffer = data;
  if (!alreadyTransparent) {
    const pass1 = floodFillRemoveBg(data, width, height, channels, false);
    if (pass1.opaqueRatio >= 0.045) {
      working = pass1.out;
    } else {
      const pass2 = floodFillRemoveBg(data, width, height, channels, true);
      working = pass2.opaqueRatio >= 0.03 ? pass2.out : data;
    }
  }

  let trimmed: Buffer;
  try {
    trimmed = await sharp(working, { raw: { width, height, channels } })
      .png()
      .trim()
      .toBuffer();
  } catch {
    trimmed = await sharp(working, { raw: { width, height, channels } }).png().toBuffer();
  }

  return sharp(trimmed)
    .resize(880, 760, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .webp({ quality: 92, alphaQuality: 100 })
    .toBuffer();
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ source: string; id: string }> },
) {
  try {
    const { source, id } = await params;
    if (source !== "files" && source !== "home" && source !== "covers") {
      return new Response("Not found", { status: 404 });
    }
    const cacheKey = `${source}:${id}`;
    const cached = cutoutCache.get(cacheKey);
    if (cached) {
      return new Response(new Uint8Array(cached), {
        headers: {
          "Content-Type": "image/webp",
          "Content-Length": String(cached.length),
          "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    let rawBytes: Buffer | null = null;
    if (source === "covers") {
      if (!/^[a-z0-9-]{2,80}$/.test(id)) {
        return new Response("Not found", { status: 404 });
      }
      const coverPath = path.join(process.cwd(), "public", "images", "category-covers", `${id}.webp`);
      rawBytes = await fs.readFile(coverPath).catch(() => null);
    } else {
      const file = source === "files" ? await readProductFile(id) : await readHomeImage(id);
      rawBytes = file ? Buffer.from(file.data) : null;
    }

    if (!rawBytes) {
      return new Response("Not found", {
        status: 404,
        headers: { "Cache-Control": "private, no-store" },
      });
    }

    const cutout = await buildTransparentCutout(rawBytes);
    rememberCutout(cacheKey, cutout);

    return new Response(new Uint8Array(cutout), {
      headers: {
        "Content-Type": "image/webp",
        "Content-Length": String(cutout.length),
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
