import { crc32, deflateRawSync } from "node:zlib";

const DOS_TIME = 0;
const DOS_DATE = 0x21;
const VERSION = 20;
const DEFLATE = 8;

export function zip(files) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const [name, content] of files) {
    const entry = entryFor(name, Buffer.from(content, "utf8"));
    locals.push(localHeader(entry), entry.data);
    centrals.push(centralHeader(entry, offset));
    offset += 30 + entry.name.length + entry.data.length;
  }
  const directory = Buffer.concat(centrals);
  return Buffer.concat([...locals, directory, endRecord(files.length, directory.length, offset)]);
}

function entryFor(name, raw) {
  return { name: Buffer.from(name), data: deflateRawSync(raw), crc: crc32(raw), size: raw.length };
}

function pack(fields) {
  const buf = Buffer.alloc(fields.reduce((n, [bytes]) => n + bytes, 0));
  let at = 0;
  for (const [bytes, value] of fields) {
    if (bytes === 2) buf.writeUInt16LE(value, at);
    else buf.writeUInt32LE(value, at);
    at += bytes;
  }
  return buf;
}

function localHeader(e) {
  const head = pack([[4, 0x04034b50], [2, VERSION], [2, 0], [2, DEFLATE], [2, DOS_TIME], [2, DOS_DATE],
    [4, e.crc], [4, e.data.length], [4, e.size], [2, e.name.length], [2, 0]]);
  return Buffer.concat([head, e.name]);
}

function centralHeader(e, offset) {
  const head = pack([[4, 0x02014b50], [2, VERSION], [2, VERSION], [2, 0], [2, DEFLATE], [2, DOS_TIME], [2, DOS_DATE],
    [4, e.crc], [4, e.data.length], [4, e.size], [2, e.name.length], [2, 0], [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]);
  return Buffer.concat([head, e.name]);
}

function endRecord(count, directorySize, directoryOffset) {
  return pack([[4, 0x06054b50], [2, 0], [2, 0], [2, count], [2, count], [4, directorySize], [4, directoryOffset], [2, 0]]);
}
