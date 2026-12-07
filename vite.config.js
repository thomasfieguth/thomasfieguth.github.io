import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import sharp from 'sharp'
import { collectPhotos, IMAGES_DIR } from './scripts/imageLibrary.mjs'

/**
 * Provides `import images from 'virtual:image-manifest'`: one entry per
 * photo in public/assets/images, as { src, to, width, height }, where src
 * is its _thumb.jpg and `to` is the page its folder belongs to. Read by
 * ImageMarquee on the Home page, so adding a photo to a page's folder is
 * all it takes to put it in the strip. In dev, adding or removing a file
 * reloads the page with the new list.
 */
function imageManifest() {
  const ID = 'virtual:image-manifest'
  const RESOLVED_ID = '\0' + ID
  let root, base

  return {
    name: 'image-manifest',
    configResolved(config) {
      root = config.root
      base = config.base
    },
    resolveId: (id) => (id === ID ? RESOLVED_ID : null),

    async load(id) {
      if (id !== RESOLVED_ID) return null
      const publicDir = path.join(root, 'public')
      const photos = collectPhotos(root)

      const missing = photos.filter((p) => !p.thumb)
      if (missing.length) {
        this.warn(
          `${missing.length} photo(s) have no _thumb.jpg and are left out of the image strip ` +
          `(run "npm run thumbs"): ${missing.map((p) => p.base).join(', ')}`,
        )
      }

      const entries = await Promise.all(photos.filter((p) => p.thumb).map(async (p) => {
        const meta = await sharp(p.thumb).metadata()
        // EXIF orientations 5-8 are rotated a quarter turn: the browser shows
        // them with width and height swapped.
        const turned = (meta.orientation ?? 1) >= 5
        return {
          src: base + path.relative(publicDir, p.thumb).split(path.sep).join('/'),
          to: p.route,
          width: turned ? meta.height : meta.width,
          height: turned ? meta.width : meta.height,
        }
      }))
      entries.sort((a, b) => a.src.localeCompare(b.src))
      return `export default ${JSON.stringify(entries)}`
    },

    configureServer(server) {
      const imagesDir = path.join(root, IMAGES_DIR)
      const refresh = (file) => {
        const rel = path.relative(imagesDir, file)
        if (rel.startsWith('..') || path.isAbsolute(rel)) return
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID)
        if (!mod) return
        server.moduleGraph.invalidateModule(mod)
        server.ws.send({ type: 'full-reload' })
      }
      server.watcher.add(imagesDir)
      server.watcher.on('add', refresh)
      server.watcher.on('unlink', refresh)
    },
  }
}

export default defineConfig({
  plugins: [react(), imageManifest()],
  // Set base to '/' for thomasfieguth.github.io (apex domain repo)
  // If deploying to a sub-path like username.github.io/repo, set to '/repo/'
  base: '/',
})
