// Cutest Cat Picture Showdown — entry program.
//
// The picture itself ships as a binary asset (cat.jpg) next to this file.
// This program only copies those bytes to the grader output, so the image
// the judge sees is exactly the AI-generated kitten picture in the repo.
// No network, no randomness, no clock: the run is fully deterministic.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_BYTES = 1048576;
const MAX_DIMENSION = 1024;

// Locate the asset relative to this file, never relative to the cwd,
// because the grader may launch the program from any working directory.
// The asset is a file the repo ships, so it is present in the sandbox
// snapshot alongside this program.
const here = dirname(fileURLToPath(import.meta.url));
const assetPath = join(here, "cat.jpg");

function readJpegDimensions(bytes) {
  // Walk the JPEG marker segments until a Start Of Frame marker gives
  // the height and width. SOF0/SOF1/SOF2 (and the other non-differential
  // SOF markers except SOF4/SOF8/SOF12) all carry dimensions the same way.
  let offset = 2; // skip the SOI marker (FF D8)
  while (offset + 9 <= bytes.length) {
    if (bytes[offset] !== 0xff) {
      throw new Error("invalid JPEG: expected a marker");
    }
    const marker = bytes[offset + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    const length = bytes.readUInt16BE(offset + 2);
    if (length < 2 || offset + 2 + length > bytes.length) {
      throw new Error("invalid JPEG: truncated segment");
    }
    const isSof =
      (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc);
    if (isSof) {
      const height = bytes.readUInt16BE(offset + 5);
      const width = bytes.readUInt16BE(offset + 7);
      return { width, height };
    }
    offset += 2 + length;
  }
  throw new Error("invalid JPEG: no Start Of Frame segment found");
}

const bytes = readFileSync(assetPath);

if (bytes.length < 3 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
  throw new Error("cat.jpg is not a valid JPEG (missing FF D8 FF magic bytes)");
}
if (bytes.length > MAX_BYTES) {
  throw new Error(`cat.jpg is ${bytes.length} bytes, over the 1 MiB gate limit`);
}
const { width, height } = readJpegDimensions(bytes);
if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
  throw new Error(`cat.jpg is ${width}x${height}, over the 1024x1024 gate limit`);
}

const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
// Only create the directory if needed; never delete anything in it,
// since the grader mounts this folder and removal would fail.
mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, "entry.png"), bytes);
console.log(`wrote entry.png (${bytes.length} bytes, ${width}x${height} JPEG)`);
