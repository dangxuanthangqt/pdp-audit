// Which URL each cached image came from (new, not in Python): `<handle>/w600/sources.json` maps the position `NN` to
// the product's image URL. Python reuses `NN.ext` whatever the URL is now, so a product whose pictures changed was
// graded on the old files. The files and the manifest keep Python's names; only this sidecar is new.

import fs from 'node:fs';
import path from 'node:path';
import { EXT_BY_TYPE } from './download';

export const SOURCES_FILE = 'sources.json';
export type ImageSources = Record<string, string>;

export function readSources(dir: string): ImageSources {
  try {
    const raw: unknown = JSON.parse(fs.readFileSync(path.join(dir, SOURCES_FILE), 'utf8'));
    return raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? (raw as ImageSources) : {};
  } catch {
    return {}; // missing or unreadable: nothing is known, so everything is downloaded again
  }
}

/** Written next to the target, then renamed, like the images. */
export function writeSources(dir: string, sources: ImageSources): void {
  const file = path.join(dir, SOURCES_FILE);
  fs.writeFileSync(`${file}.part`, JSON.stringify(sources, null, 2), 'utf8');
  fs.renameSync(`${file}.part`, file);
}

/** Delete the cached file(s) of this stem, whatever the extension. */
export function dropCached(stem: string): void {
  for (const ext of Object.values(EXT_BY_TYPE)) fs.rmSync(stem + ext, { force: true });
}
