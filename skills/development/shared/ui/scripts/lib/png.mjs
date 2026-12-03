import { deflateSync, inflateSync } from "node:zlib";

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const RGBA_CHANNELS = 4;
const BIT_DEPTH = 8;
const CHUNK_HEADER = 8;
const IHDR_BYTES = 13;
const WORD = 4;
const IHDR_DEPTH_AT = 8;
const IHDR_COLOR_AT = 9;
const IHDR_INTERLACE_AT = 12;
const OPAQUE = 255;
const BYTE = 256;
const CRC_POLY = 0xedb88320;
const CRC_BITS = 8;
const CHANNELS = { 0: 1, 2: 3, 4: 2, 6: 4 };
const COLOR_RGBA = 6;
const FILTER = { none: 0, sub: 1, up: 2, average: 3, paeth: 4 };
const CRC_TABLE = buildCrcTable();

export function decodePng(buffer) {
  if (!buffer.subarray(0, SIGNATURE.length).equals(SIGNATURE)) throw new Error("not a PNG");
  const { header, idat } = readChunks(buffer);
  const channels = CHANNELS[header.colorType];
  if (header.bitDepth !== BIT_DEPTH || !channels) throw new Error("unsupported PNG: needs 8-bit gray, RGB, or RGBA");
  if (header.interlace) throw new Error("unsupported PNG: interlaced");
  const rows = unfilter({ ...header, channels, raw: inflateSync(Buffer.concat(idat)) });
  return { width: header.width, height: header.height, data: toRgba(rows, channels) };
}

export function encodePng(image, filter = FILTER.none) {
  const stride = image.width * RGBA_CHANNELS;
  const rows = [];
  for (let y = 0; y < image.height; y += 1) {
    const row = image.data.subarray(y * stride, (y + 1) * stride);
    const prior = y ? image.data.subarray((y - 1) * stride, y * stride) : new Uint8Array(stride);
    rows.push(Buffer.from([filter]), Buffer.from(filterRow({ filter, row, prior, bpp: RGBA_CHANNELS })));
  }
  const header = Buffer.alloc(IHDR_BYTES);
  header.writeUInt32BE(image.width, 0);
  header.writeUInt32BE(image.height, WORD);
  header[IHDR_DEPTH_AT] = BIT_DEPTH;
  header[IHDR_COLOR_AT] = COLOR_RGBA;
  return Buffer.concat([SIGNATURE, chunk("IHDR", header), chunk("IDAT", deflateSync(Buffer.concat(rows))), chunk("IEND", Buffer.alloc(0))]);
}

export { FILTER };

function readChunks(buffer) {
  const idat = [];
  let header = null;
  for (let at = SIGNATURE.length; at < buffer.length;) {
    const length = buffer.readUInt32BE(at);
    const type = buffer.toString("latin1", at + WORD, at + CHUNK_HEADER);
    const body = buffer.subarray(at + CHUNK_HEADER, at + CHUNK_HEADER + length);
    if (type === "IHDR") header = readHeader(body);
    if (type === "IDAT") idat.push(body);
    at += CHUNK_HEADER + length + WORD;
  }
  if (!header || !idat.length) throw new Error("PNG has no IHDR or IDAT");
  return { header, idat };
}

function readHeader(body) {
  return {
    width: body.readUInt32BE(0),
    height: body.readUInt32BE(WORD),
    bitDepth: body[IHDR_DEPTH_AT],
    colorType: body[IHDR_COLOR_AT],
    interlace: body[IHDR_INTERLACE_AT],
  };
}

function unfilter(png) {
  const stride = png.width * png.channels;
  const out = new Uint8Array(stride * png.height);
  let prior = new Uint8Array(stride);
  for (let y = 0; y < png.height; y += 1) {
    const start = y * (stride + 1);
    const filtered = png.raw.subarray(start + 1, start + 1 + stride);
    const row = reconstructRow({ filter: png.raw[start], filtered, prior, bpp: png.channels });
    out.set(row, y * stride);
    prior = row;
  }
  return out;
}

function reconstructRow(line) {
  const row = new Uint8Array(line.filtered.length);
  for (let i = 0; i < row.length; i += 1) {
    const left = i >= line.bpp ? row[i - line.bpp] : 0;
    const upLeft = i >= line.bpp ? line.prior[i - line.bpp] : 0;
    row[i] = (line.filtered[i] + predict(line.filter, { left, up: line.prior[i], upLeft })) % BYTE;
  }
  return row;
}

function filterRow(line) {
  const out = new Uint8Array(line.row.length);
  for (let i = 0; i < out.length; i += 1) {
    const left = i >= line.bpp ? line.row[i - line.bpp] : 0;
    const upLeft = i >= line.bpp ? line.prior[i - line.bpp] : 0;
    out[i] = (line.row[i] - predict(line.filter, { left, up: line.prior[i], upLeft }) + BYTE) % BYTE;
  }
  return out;
}

function predict(filter, near) {
  if (filter === FILTER.sub) return near.left;
  if (filter === FILTER.up) return near.up;
  if (filter === FILTER.average) return Math.floor((near.left + near.up) / 2);
  if (filter === FILTER.paeth) return paeth(near);
  if (filter === FILTER.none) return 0;
  throw new Error("bad PNG filter " + filter);
}

function paeth(near) {
  const estimate = near.left + near.up - near.upLeft;
  const toLeft = Math.abs(estimate - near.left);
  const toUp = Math.abs(estimate - near.up);
  const toUpLeft = Math.abs(estimate - near.upLeft);
  if (toLeft <= toUp && toLeft <= toUpLeft) return near.left;
  return toUp <= toUpLeft ? near.up : near.upLeft;
}

function toRgba(pixels, channels) {
  if (channels === RGBA_CHANNELS) return pixels;
  const count = pixels.length / channels;
  const out = new Uint8Array(count * RGBA_CHANNELS);
  for (let p = 0; p < count; p += 1) {
    const src = pixels.subarray(p * channels, (p + 1) * channels);
    const gray = channels <= 2;
    out.set([src[0], gray ? src[0] : src[1], gray ? src[0] : src[2], channels % 2 ? OPAQUE : src[channels - 1]], p * RGBA_CHANNELS);
  }
  return out;
}

function chunk(type, body) {
  const length = Buffer.alloc(WORD);
  length.writeUInt32BE(body.length, 0);
  const typed = Buffer.concat([Buffer.from(type, "latin1"), body]);
  const crc = Buffer.alloc(WORD);
  crc.writeUInt32BE(crc32(typed), 0);
  return Buffer.concat([length, typed, crc]);
}

function crc32(bytes) {
  let crc = -1;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & (BYTE - 1)] ^ (crc >>> CRC_BITS);
  return (crc ^ -1) >>> 0;
}

function buildCrcTable() {
  return Array.from({ length: BYTE }, (_, n) => {
    let c = n;
    for (let k = 0; k < CRC_BITS; k += 1) c = c & 1 ? CRC_POLY ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
}
