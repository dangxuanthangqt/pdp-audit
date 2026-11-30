// Hand-made zip archives for the guard tests: local entries hold no data, the central directory DECLARES sizes. That
// is exactly what a zip bomb looks like to a reader that only looks at the central directory.

export interface CraftedEntry {
  name: string;
  /** Uncompressed size written into the central directory. */
  declaredSize: number;
  /** Write the size as 0xFFFFFFFF + a Zip64 extra field. */
  zip64?: boolean;
}
export interface CraftOptions {
  /** Write a Zip64 end-of-central-directory record + locator and 0xFFFF counts. */
  zip64End?: boolean;
  /** Point the central directory beyond the end of the file. */
  badCdOffset?: boolean;
  /** Claim this many entries in the end record. */
  entryCountLie?: number;
}

const u16 = (n: number) => { const b = Buffer.alloc(2); b.writeUInt16LE(n); return b; };
const u32 = (n: number) => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; };
const u64 = (n: number) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b; };

export function craftZip(entries: CraftedEntry[], opts: CraftOptions = {}): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name);
    const local = Buffer.concat([u32(0x04034b50), u16(20), u16(0), u16(0), u16(0), u16(0), u32(0), u32(0), u32(0), u16(name.length), u16(0), name]);
    const extra = e.zip64 ? Buffer.concat([u16(1), u16(8), u64(e.declaredSize)]) : Buffer.alloc(0);
    centrals.push(Buffer.concat([
      u32(0x02014b50), u16(20), u16(20), u16(0), u16(0), u16(0), u16(0), u32(0), u32(0),
      u32(e.zip64 ? 0xffffffff : e.declaredSize), u16(name.length), u16(extra.length), u16(0), u16(0), u16(0), u32(0), u32(offset), name, extra,
    ]));
    locals.push(local);
    offset += local.length;
  }
  const cd = Buffer.concat(centrals);
  const cdOffset = opts.badCdOffset ? offset + 99_999 : offset;
  const count = opts.entryCountLie ?? entries.length;
  const tail: Buffer[] = [];
  if (opts.zip64End) {
    const z64Start = offset + cd.length;
    tail.push(
      Buffer.concat([u32(0x06064b50), u64(44), u16(45), u16(45), u32(0), u32(0), u64(count), u64(count), u64(cd.length), u64(cdOffset)]),
      Buffer.concat([u32(0x07064b50), u32(0), u64(z64Start), u32(1)]),
    );
  }
  const c16 = opts.zip64End ? 0xffff : count;
  tail.push(Buffer.concat([u32(0x06054b50), u16(0), u16(0), u16(c16), u16(c16), u32(opts.zip64End ? 0xffffffff : cd.length), u32(opts.zip64End ? 0xffffffff : cdOffset), u16(0)]));
  return Buffer.concat([...locals, cd, ...tail]);
}
