/**
 * imageAspectRatio.js
 *
 * Plain async media-dimension loaders with a module-level cache, shared by
 * useImageAspectRatio (single-image hook usage) and FeatureGrid (which
 * needs several items' ratios before it can lay out, something a per-item
 * hook can't do, since hooks can't be called in a loop over a dynamic
 * item list).
 */
const ratioCache = new Map()

/**
 * Resolves an image's natural width/height ratio. Never rejects — a
 * failed load (404, etc.) resolves to `fallbackRatio` with status
 * 'error', so a caller doing a batch preload for layout purposes can
 * always proceed once every promise settles.
 *
 * @returns {Promise<{ratio: number, status: 'loaded'|'error'}>}
 */
export function loadImageAspectRatio(src, fallbackRatio = 4 / 3) {
  if (!src) return Promise.resolve({ ratio: fallbackRatio, status: 'error' })

  const cached = ratioCache.get(src)
  if (cached !== undefined) return Promise.resolve({ ratio: cached, status: 'loaded' })

  return new Promise((resolve) => {
    const img = new Image()

    img.onload = () => {
      const ratio = img.naturalWidth > 0 && img.naturalHeight > 0
        ? img.naturalWidth / img.naturalHeight
        : fallbackRatio
      ratioCache.set(src, ratio)
      resolve({ ratio, status: 'loaded' })
    }

    img.onerror = () => {
      // Cache the fallback too, so a broken image isn't re-requested (and
      // re-fails) on every subsequent layout pass.
      ratioCache.set(src, fallbackRatio)
      resolve({ ratio: fallbackRatio, status: 'error' })
    }

    img.src = src
  })
}

/**
 * Video counterpart of loadImageAspectRatio: reads videoWidth/videoHeight
 * from the metadata alone (preload="metadata"), without downloading the
 * whole file. Same cache, same never-rejects contract.
 *
 * @returns {Promise<{ratio: number, status: 'loaded'|'error'}>}
 */
export function loadVideoAspectRatio(src, fallbackRatio = 16 / 9) {
  if (!src) return Promise.resolve({ ratio: fallbackRatio, status: 'error' })

  const cached = ratioCache.get(src)
  if (cached !== undefined) return Promise.resolve({ ratio: cached, status: 'loaded' })

  return new Promise((resolve) => {
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.muted = true

    const finish = (ratio, status) => {
      ratioCache.set(src, ratio)
      video.removeAttribute('src')
      video.load()   // release the connection
      resolve({ ratio, status })
    }

    video.onloadedmetadata = () => {
      const ok = video.videoWidth > 0 && video.videoHeight > 0
      finish(ok ? video.videoWidth / video.videoHeight : fallbackRatio, ok ? 'loaded' : 'error')
    }
    video.onerror = () => finish(fallbackRatio, 'error')

    video.src = src
  })
}

/**
 * Natural ratio of whatever a media item shows: its `thumb` image if it
 * has one, else its photo or video `src`.
 */
export function loadMediaAspectRatio(item, fallbackRatio = 4 / 3) {
  if (item.thumb) return loadImageAspectRatio(item.thumb, fallbackRatio)
  if (item.type === 'video') return loadVideoAspectRatio(item.src, fallbackRatio)
  return loadImageAspectRatio(item.src, fallbackRatio)
}

/** Synchronous cache read — undefined if `src` hasn't resolved yet. */
export function getCachedAspectRatio(src) {
  return ratioCache.get(src)
}
