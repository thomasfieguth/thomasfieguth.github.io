/**
 * make-thumbs.mjs
 *
 * Writes <name>_thumb.jpg next to every photo in public/assets/images that
 * doesn't have one yet: 360px tall, JPEG whatever the source format (PNGs
 * get a white background in place of transparency). Existing thumbnails are
 * left alone, so this is cheap to re-run and runs at the start of every
 * `npm run build`. Run `npm run thumbs` after adding photos to see them in
 * the Home page's image strip during `npm run dev`. To redo a thumbnail,
 * delete its _thumb.jpg and run this again.
 */
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { collectPhotos } from './imageLibrary.mjs'

const THUMB_HEIGHT = 360   // 2x the strip's 180px display height
const QUALITY = 70

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const kb = (bytes) => `${Math.round(bytes / 1024)} KB`

let made = 0, inBytes = 0, outBytes = 0
for (const photo of collectPhotos(root)) {
  const source = photo.original ?? photo.card
  if (photo.thumb || !source) continue

  const out = path.join(photo.dir, `${photo.base}_thumb.jpg`)
  await sharp(source)
    .rotate()                                   // bake in EXIF orientation
    .resize({ height: THUMB_HEIGHT, withoutEnlargement: true })
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: QUALITY, mozjpeg: true })
    .toFile(out)

  const before = fs.statSync(source).size, after = fs.statSync(out).size
  inBytes += before; outBytes += after; made++
  console.log(`  ${path.relative(root, out)}  ${kb(before)} -> ${kb(after)}`)
}

console.log(made
  ? `make-thumbs: wrote ${made} thumbnail(s), ${kb(inBytes)} -> ${kb(outBytes)}`
  : 'make-thumbs: every photo already has a thumbnail')
