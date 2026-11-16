import { useEffect, useMemo, useState } from 'react'
import Lightbox from '../viewers/Lightbox.jsx'
import MediaFrame from '../viewers/MediaFrame.jsx'
import Placeholder from '../viewers/Placeholder.jsx'
import useContainerWidth from '../../hooks/useContainerWidth.js'
import useLightboxSequence from '../../hooks/useLightboxSequence.js'
import { layoutFeatureGrid } from '../../utils/featureLayout.js'
import { loadMediaAspectRatio } from '../../utils/imageAspectRatio.js'
import styles from './FeatureGrid.module.css'

// Space between items, px. Lives here, not in CSS, because the layout math
// (featureLayout.js) needs the number.
const GAP = 16
const DEFAULT_SCALE = 2
const FALLBACK_RATIO = 4 / 3

const hasMedia = (item) => !item.placeholder && item.type !== 'text'
const mediaKey = (item) => item.thumb ?? item.src

/**
 * FeatureGrid
 *
 * One large "main" item at its natural aspect ratio on the left, with the
 * other items as tiles packed in rows beside and below it, filling the
 * grid's width with no gaps. Tiles in a row share one box; rows may differ
 * in size and shape (kept roughly alike). The arrangement is re-chosen as
 * the width changes (see utils/featureLayout.js); tiles may wrap below the
 * main item but never sit to its left. Captions are overlaid on the bottom
 * of each item.
 *
 * Props:
 *   items      CaptionGridItem[] (see CaptionGrid.jsx), plus:
 *                scale?  number — on one item: marks it as the main item,
 *                        and sets roughly how many times larger (linear
 *                        size) than a tile it should be. Defaults to the
 *                        first item, scale 2.
 *                ratio?  number — the main item's width/height, to skip
 *                        measuring it on load.
 *   tileRatio  number?  — preferred tile width/height. By default the tile
 *              shapes follow the tiles' own media ratios (least cropping).
 *
 * Tiles honour maximumCutoffRatio / xMove / yMove exactly as in CaptionGrid
 * (MediaFrame applies them to whatever box shape the layout picks). A tile
 * with maximumCutoffRatio may be moved out of data order into a row whose
 * box shape suits it, to avoid black bars.
 */
export default function FeatureGrid({ items = [], tileRatio }) {
  const [ref, width] = useContainerWidth()

  const mainIndex = Math.max(0, items.findIndex((item) => item.scale != null))
  const main = items[mainIndex]
  const tiles = items.filter((_, i) => i !== mainIndex)
  const scale = main?.scale ?? DEFAULT_SCALE

  // Natural ratios of every item's media, keyed by src, filled in as they
  // load. The layout runs with fallbacks until then.
  const [ratios, setRatios] = useState({})
  const keys = items.filter(hasMedia).map(mediaKey).join('|')
  useEffect(() => {
    let cancelled = false
    for (const item of items.filter(hasMedia)) {
      loadMediaAspectRatio(item, FALLBACK_RATIO).then(({ ratio }) => {
        if (!cancelled) setRatios((prev) => ({ ...prev, [mediaKey(item)]: ratio }))
      })
    }
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys])

  const mainRatio = main?.ratio ?? (main && hasMedia(main) ? ratios[mediaKey(main)] : null) ?? FALLBACK_RATIO
  const tileRatios = tiles.map((t) => (hasMedia(t) ? ratios[mediaKey(t)] : undefined))
  const tileCutoffs = tiles.map((t) => (hasMedia(t) ? t.maximumCutoffRatio : undefined))
  const tileRatiosKey = tileRatios.join('|')
  const tileCutoffsKey = tileCutoffs.join('|')

  const layout = useMemo(
    () => layoutFeatureGrid({ width, gap: GAP, mainRatio, scale, n: tiles.length, tileRatios, tileCutoffs, tileRatio }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [width, mainRatio, scale, tiles.length, tileRatiosKey, tileCutoffsKey, tileRatio],
  )

  // Visual order: main first, then tiles row-major as the layout placed
  // them (it may move letterboxed tiles to better-shaped boxes). The
  // lightbox follows the same order.
  const order = layout?.order ?? tiles.map((_, i) => i)
  const ordered = main ? [main, ...order.map((i) => tiles[i])] : []
  const rects = layout ? [layout.main, ...order.map((i) => layout.tiles[i])] : []
  const viewableItems = ordered.filter(hasMedia)
  const lightbox = useLightboxSequence(viewableItems)
  const openItem = lightbox.openItem

  if (!main) return null

  return (
    <div ref={ref} className={styles.grid} style={{ height: layout ? `${Math.round(layout.height)}px` : undefined }}>
      {layout && ordered.map((item, i) => (
        <Tile
          key={mediaKey(item) ?? `${item.caption}-${i}`}
          item={item}
          rect={rects[i]}
          isMain={i === 0}
          onOpen={() => lightbox.open(item)}
        />
      ))}

      {openItem && (
        <Lightbox
          src={openItem.src}
          alt={openItem.alt ?? openItem.caption}
          type={openItem.type}
          onClose={lightbox.close}
          onPrev={lightbox.prev}
          onNext={lightbox.next}
        />
      )}
    </div>
  )
}

// Snap edges (not sizes) to whole pixels, so neighbouring items keep an
// exact, even gap instead of blurry sub-pixel seams.
function snap({ x, y, w, h }) {
  const left = Math.round(x)
  const top = Math.round(y)
  return { left, top, width: Math.round(x + w) - left, height: Math.round(y + h) - top }
}

function Tile({ item, rect, isMain, onOpen }) {
  return (
    <figure className={`${styles.item} ${isMain ? styles.main : ''}`} style={snap(rect)}>
      {item.type === 'text' ? (
        <div className={styles.textTile}>
          <span className={styles.textTileLabel}>{item.caption}</span>
        </div>
      ) : item.placeholder ? (
        <Placeholder label={item.type === 'video' ? 'Video needed' : 'Image needed'} note={item.note} />
      ) : (
        <button type="button" className={styles.mediaButton} onClick={onOpen} aria-label={item.caption}>
          {/* A `thumb` is always a still image, whatever the item's own type. */}
          <MediaFrame
            type={item.type === 'video' && !item.thumb ? 'video' : 'photo'}
            src={mediaKey(item)}
            alt={item.alt ?? item.caption}
            maximumCutoffRatio={item.maximumCutoffRatio}
            xMove={item.xMove}
            yMove={item.yMove}
            zoomOnHover
          />
        </button>
      )}
      {item.type !== 'text' && item.caption && (
        <figcaption className={styles.caption}>
          {item.caption}
          {item.link && (
            <>
              {' · '}
              <a href={item.link.href} target="_blank" rel="noopener noreferrer" className={styles.captionLink}>
                {item.link.label}
              </a>
            </>
          )}
        </figcaption>
      )}
    </figure>
  )
}
