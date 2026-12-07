/**
 * imageLibrary.mjs
 *
 * Finds every photo under public/assets/images and groups its variants
 * (foo.png, foo_card.jpg, foo_thumb.jpg) into one entry. Shared by
 * scripts/make-thumbs.mjs (which fills in missing _thumb.jpg files) and
 * the image-manifest plugin in vite.config.js (which feeds the Home page's
 * scrolling image strip).
 *
 * A photo's folder is also its page: projects/capstone/x.jpg belongs to
 * /projects/capstone, hobbies/x.jpg to /hobbies.
 */
import fs from 'node:fs'
import path from 'node:path'

export const IMAGES_DIR = path.join('public', 'assets', 'images')

// Folders that hold images but are not a page of their own. Files directly
// in IMAGES_DIR (og.jpg, 404_calm.jpg) are skipped too.
const SKIP_DIRS = new Set(['hero', 'logo'])

const PHOTO = /\.(jpe?g|png|webp)$/i
const VARIANT = /_(thumb|card)$/

/**
 * @param {string} root  project root (absolute)
 * @returns {{ base: string, dir: string, route: string,
 *             original?: string, card?: string, thumb?: string }[]}
 *          one entry per photo; dir and file paths are absolute
 */
export function collectPhotos(root) {
  const imagesDir = path.join(root, IMAGES_DIR)
  const groups = new Map()

  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        if (dir === imagesDir && SKIP_DIRS.has(entry.name)) continue
        walk(full)
        continue
      }
      if (dir === imagesDir || !PHOTO.test(entry.name)) continue

      const stem = entry.name.replace(/\.[^.]+$/, '')
      const variant = stem.match(VARIANT)?.[1] ?? 'original'
      const base = stem.replace(VARIANT, '')
      const key = path.join(dir, base)

      if (!groups.has(key)) {
        const rel = path.relative(imagesDir, dir).split(path.sep).join('/')
        groups.set(key, { base, dir, route: `/${rel}` })
      }
      groups.get(key)[variant] = full
    }
  }

  walk(imagesDir)
  return [...groups.values()]
}
