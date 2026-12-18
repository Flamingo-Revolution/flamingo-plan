/**
 * A ZIP of files, stored without compression (the PDFs and PNGs are compressed already), for "Shkarko të gjitha" in
 * the materials editor. Enough of the format for every unzip tool: local headers, a central directory, UTF-8 names.
 */
const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (d: Uint8Array) => { let c = 0xffffffff; for (const b of d) c = table[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

export function zip(files: { name: string; data: Uint8Array }[]): Blob {
  const enc = new TextEncoder();
  const now = new Date();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const parts: BlobPart[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const crc = crc32(f.data);
    const head = (sig: number, extra: number) => {
      const b = new Uint8Array(extra + name.length);
      const v = new DataView(b.buffer);
      v.setUint32(0, sig, true);
      return { b, v };
    };
    // Local file header.
    const l = head(0x04034b50, 30);
    l.v.setUint16(4, 20, true); l.v.setUint16(6, 0x0800, true); l.v.setUint16(8, 0, true);
    l.v.setUint16(10, time, true); l.v.setUint16(12, date, true); l.v.setUint32(14, crc, true);
    l.v.setUint32(18, f.data.length, true); l.v.setUint32(22, f.data.length, true); l.v.setUint16(26, name.length, true);
    l.b.set(name, 30);
    // Central directory entry.
    const c = head(0x02014b50, 46);
    c.v.setUint16(4, 20, true); c.v.setUint16(6, 20, true); c.v.setUint16(8, 0x0800, true); c.v.setUint16(10, 0, true);
    c.v.setUint16(12, time, true); c.v.setUint16(14, date, true); c.v.setUint32(16, crc, true);
    c.v.setUint32(20, f.data.length, true); c.v.setUint32(24, f.data.length, true); c.v.setUint16(28, name.length, true);
    c.v.setUint32(42, offset, true);
    c.b.set(name, 46);
    parts.push(l.b as BlobPart, f.data as BlobPart);
    central.push(c.b);
    offset += l.b.length + f.data.length;
  }
  const size = central.reduce((s, c) => s + c.length, 0);
  const end = new Uint8Array(22);
  const v = new DataView(end.buffer);
  v.setUint32(0, 0x06054b50, true); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true);
  v.setUint32(12, size, true); v.setUint32(16, offset, true);
  return new Blob([...parts, ...(central as BlobPart[]), end as BlobPart], { type: 'application/zip' });
}

/**
 * A file from a ZIP made by `zip` above (stored, sizes in the local headers), by name: for opening the package
 * (paketa.json) from a downloaded ZIP. Undefined when it is not there or the ZIP is compressed (made elsewhere).
 */
export function unzipFile(bytes: Uint8Array, name: string): Uint8Array | undefined {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const dec = new TextDecoder();
  let at = 0;
  while (at + 30 <= bytes.length && v.getUint32(at, true) === 0x04034b50) {
    const method = v.getUint16(at + 8, true);
    const size = v.getUint32(at + 18, true);
    const nameLen = v.getUint16(at + 26, true);
    const extraLen = v.getUint16(at + 28, true);
    const start = at + 30 + nameLen + extraLen;
    if (dec.decode(bytes.subarray(at + 30, at + 30 + nameLen)) === name) return method === 0 ? bytes.slice(start, start + size) : undefined;
    at = start + size;
  }
  return undefined;
}
