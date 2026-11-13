import { useState, useCallback } from 'react'
import AlphaSlider from './AlphaSlider.jsx'
import CompactProgression from './CompactProgression.jsx'
import Lightbox from './Lightbox.jsx'
import MediaFrame from './MediaFrame.jsx'
import styles from './PhotoProgression.module.css'

/**
 * PhotoProgression
 *
 * Displays a sequence of photos with crossfade transitions.
 * Auto-advances in a forward cycle, crossfading the last photo back into
 * the first: 0→1→…→N-1→0→…
 * Clicking the frame opens a lightbox with whichever photo was dominant
 * at that moment; auto-advance pauses while the lightbox is open.
 *
 * Props:
 *   steps   { label: string, image: string }[]   — ordered photo steps
 *   config  {
 *     waitMs       number  — ms to hold at each step before advancing  (default 2500)
 *     fadeMs       number  — ms for the crossfade transition            (default 600)
 *     aspectRatio  string  — CSS aspect-ratio of the photo frame, e.g. '16 / 9',
 *                            or 'auto' to match the first loaded image's own
 *                            aspect ratio                                (default 'auto')
 *     maxWidth     string|number  — CSS max-width of the whole component
 *     maxHeight    string|number  — CSS max-height of the photo frame
 *     hideSlider   boolean — hide the docked slider; auto-advance still runs (default false)
 *     compactText  boolean — replace the slider with a dot/progress bar and the
 *                            current step's label (if any) crossfading above it
 *                            (see CompactProgression)                   (default false)
 *   }
 *   maximumCutoffRatio, xMove, yMove  number?  — crop adjustments, passed
 *            straight through to MediaFrame for every step (see there). By
 *            default each photo is cropped to fill the frame.
 *   compact  boolean  — hide step-name labels in the docked slider, keep the
 *                       track/thumb (default false)
 *   onOpen   (({ dominantIndex }) => void)?  — when provided, called on click with the
 *            index of whichever step is dominant instead of opening PhotoProgression's
 *            own lightbox. Lets a parent grid (e.g. ManualGrid) open a shared lightbox
 *            that can step to sibling grid items with the arrow keys.
 *   paused   boolean  — forces auto-advance to pause, e.g. while a parent-owned
 *            fullscreen view seeded from this component is on screen (default false)
 */
export default function PhotoProgression({
  steps = [],
  config = {},
  maximumCutoffRatio,
  xMove,
  yMove,
  compact = false,
  onOpen,
  paused = false,
}) {
  const {
    waitMs      = 2500,
    fadeMs      = 600,
    aspectRatio = 'auto',
    maxWidth,
    maxHeight,
    hideSlider  = false,
    compactText = false,
  } = config

  // Slider mode: fractional position 0..N, driven by AlphaSlider (loop);
  // N-1..N is the last→first wrap crossfade.
  const [position, setPosition] = useState(0)
  // compactText mode: the two steps being blended + blend factor, driven by
  // CompactProgression.
  const [blend, setBlend] = useState({ from: 0, to: 0, fade: 1 })
  // Measured natural aspect ratio, used when aspectRatio === 'auto'
  const [autoAspect, setAutoAspect] = useState(null)
  // Snapshot of whichever image was dominant when the frame was clicked
  // (standalone fallback only — used when no `onOpen` is provided)
  const [lightboxStep, setLightboxStep] = useState(null)

  const handleFrame = useCallback((next) => {
    setBlend(prev => (
      prev.from === next.from && prev.to === next.to && prev.fade === next.fade ? prev : next
    ))
  }, [])

  const count = steps.length
  if (count === 0) return null

  // Derive which two images to crossfade between and the blend factor
  let indexA, indexB, alpha   // alpha: 0 = fully A, 1 = fully B
  if (compactText) {
    const done = blend.fade >= 1
    indexA = done ? blend.to : blend.from
    indexB = blend.to
    alpha  = done ? 0 : blend.fade
  } else {
    const clampedPos = Math.max(0, Math.min(count, position))
    const floor      = Math.floor(clampedPos)
    indexA = floor % count
    indexB = (floor + 1) % count
    alpha  = clampedPos - floor
  }

  const imageA = steps[indexA]?.image
  const imageB = steps[indexB]?.image

  // Whichever image is more visible right now is "the" current photo
  const dominantIndex = alpha < 0.5 ? indexA : indexB

  // Once the first image loads, lock the frame to its natural ratio so
  // nothing gets cropped. Falls back to 16:9 until that measurement lands.
  const handleImageLoad = (e) => {
    if (aspectRatio !== 'auto' || autoAspect) return
    const { naturalWidth, naturalHeight } = e.target
    if (naturalWidth && naturalHeight) {
      setAutoAspect(`${naturalWidth} / ${naturalHeight}`)
    }
  }

  const frameAspectRatio = aspectRatio === 'auto' ? (autoAspect ?? '16 / 9') : aspectRatio
  const handleOpen = onOpen ? () => onOpen({ dominantIndex }) : () => setLightboxStep(steps[dominantIndex])
  const effectivePaused = paused || lightboxStep !== null

  return (
    <div className={styles.wrapper} style={{ maxWidth }}>
      {/* Photo frame */}
      <div
        className={styles.frame}
        style={{ aspectRatio: frameAspectRatio, maxHeight }}
        onClick={handleOpen}
        role="button"
        tabIndex={0}
        aria-label="View larger photo"
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') handleOpen()
        }}
      >

        {/* Base image — always rendered */}
        <div key={imageA} className={styles.layer}>
          <MediaFrame
            src={imageA}
            alt={steps[indexA]?.label ?? ''}
            maximumCutoffRatio={maximumCutoffRatio}
            xMove={xMove}
            yMove={yMove}
            onLoad={handleImageLoad}
          />
        </div>

        {/* Overlay image — fades in as alpha increases */}
        {indexB !== indexA && (
          <div key={imageB} className={`${styles.layer} ${styles.overlay}`} style={{ opacity: alpha }}>
            <MediaFrame
              src={imageB}
              alt={steps[indexB]?.label ?? ''}
              maximumCutoffRatio={maximumCutoffRatio}
              xMove={xMove}
              yMove={yMove}
            />
          </div>
        )}
      </div>

      {/* Controls — kept mounted when hidden, since they drive the auto-advance */}
      {compactText ? (
        <div className={`${styles.sliderDock} ${styles.sliderDockCompact} ${hideSlider ? styles.hidden : ''}`}>
          <CompactProgression
            labels={steps.map(s => s.label)}
            onFrame={handleFrame}
            paused={effectivePaused}
            waitMs={waitMs}
            fadeMs={fadeMs}
          />
        </div>
      ) : (
        <div className={`${styles.sliderDock} ${hideSlider ? styles.hidden : ''}`}>
          <AlphaSlider
            value={position}
            onChange={setPosition}
            labels={steps.map(s => s.label)}
            paused={effectivePaused}
            waitMs={waitMs}
            fadeMs={fadeMs}
            showLabels={!compact}
            loop
          />
        </div>
      )}

      {/* Lightbox — frozen on whichever photo was showing at click time.
          Standalone fallback only; unreachable when `onOpen` is provided. */}
      {lightboxStep && (
        <Lightbox
          src={lightboxStep.image}
          alt={lightboxStep.label ?? ''}
          onClose={() => setLightboxStep(null)}
        />
      )}
    </div>
  )
}
