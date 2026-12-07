/**
 * ImageMarquee.jsx
 *
 * Endless, auto-scrolling strip of every photo on the site, in a new random
 * order on each page load. Each photo links to the page it belongs to. The
 * arrow buttons (shown while the mouse is over the strip) push it back or
 * ahead; the strip keeps creeping forward the whole time and never stops.
 *
 * The photo list comes from the image-manifest plugin in vite.config.js,
 * which scans public/assets/images at build time, so nothing here lists
 * images by hand.
 *
 * Motion: the shuffled list is rendered twice in a row, so shifting the row
 * by exactly one copy's width looks identical. Every animation frame the
 * row moves left at a constant speed, plus a share of any distance still
 * owed from arrow clicks (eased out, so clicks glide and stack), and the
 * position wraps within one copy's width. That is done in JS, not as a CSS
 * animation, because a CSS animation can't be shifted mid-run without a
 * visible jump.
 *
 * Loading: photos aren't lazy-loaded one by one, since a lazy image that
 * slides in sideways could stay blank until something (like a mouse move)
 * made the browser check it again. Instead the whole strip is watched (it
 * only moves when the page scrolls), and every photo starts loading once it
 * gets near the screen.
 */
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import images from 'virtual:image-manifest'
import { getPageMeta, notFoundMeta } from '../../data/pageMeta.js'
import styles from './ImageMarquee.module.css'

// Seconds to scroll the length of one strip-height. At the strip's 180px
// height that is about 50px a second.
const SECONDS_PER_HEIGHT = 3.6

// One arrow click moves the strip by this share of its visible width...
const ARROW_STEP = 0.6
// ...gliding there with this time constant in seconds (about 95% of the
// way after three of them).
const ARROW_EASE = 0.15

// How far below (or above) the screen the strip starts loading its photos.
const LOAD_MARGIN = '800px 0px'

// Page name for a link's accessible label: the tab title up to " · ".
const pageName = (to) => getPageMeta(to).title.split(' · ')[0]

function shuffled(list) {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

export default function ImageMarquee() {
  // Shuffled once per mount; a folder with no matching route is dropped
  // rather than linking to the 404 page.
  const [order] = useState(() =>
    shuffled(images.filter((img) => getPageMeta(img.to) !== notFoundMeta)))

  const marqueeRef = useRef(null)
  const trackRef = useRef(null)
  // Distance in px still to travel from arrow clicks; positive moves the
  // strip right (back to photos that already went by).
  const owedRef = useRef(0)
  const [nearScreen, setNearScreen] = useState(false)

  useEffect(() => {
    const el = marqueeRef.current
    if (!el || nearScreen) return
    if (!('IntersectionObserver' in window)) {
      setNearScreen(true)
      return
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setNearScreen(true)
    }, { rootMargin: LOAD_MARGIN })
    observer.observe(el)
    return () => observer.disconnect()
  }, [nearScreen])

  useEffect(() => {
    const track = trackRef.current
    if (!track) return
    // With reduced motion the strip only moves when an arrow is clicked.
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let offset = 0
    let last = performance.now()
    let frame

    const tick = (now) => {
      // Capped so a frame after a backgrounded tab doesn't leap ahead.
      const dt = Math.min((now - last) / 1000, 0.1)
      last = now

      const loop = track.offsetWidth / 2           // one copy, gap included
      const drift = reduceMotion.matches ? 0 : (track.offsetHeight / SECONDS_PER_HEIGHT) * dt
      const glide = owedRef.current * (1 - Math.exp(-dt / ARROW_EASE))
      owedRef.current -= glide

      offset += glide - drift
      if (loop > 0) offset = ((offset % loop) - loop) % loop   // keep in (-loop, 0]
      track.style.transform = `translate3d(${offset}px, 0, 0)`
      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [])

  // direction: -1 = back (left arrow), +1 = ahead (right arrow)
  const step = (direction) => {
    const width = marqueeRef.current?.clientWidth ?? 0
    owedRef.current -= direction * width * ARROW_STEP
  }

  if (order.length === 0) return null

  const copy = (hidden) => (
    <div className={styles.group} aria-hidden={hidden || undefined}>
      {order.map((img) => (
        <Link
          key={img.src}
          to={img.to}
          className={styles.item}
          aria-label={pageName(img.to)}
          tabIndex={hidden ? -1 : undefined}
          draggable={false}
        >
          <img
            src={nearScreen ? img.src : undefined}
            width={img.width}
            height={img.height}
            alt=""
            decoding="async"
            draggable={false}
          />
        </Link>
      ))}
    </div>
  )

  return (
    <div className={styles.root}>
      <div ref={marqueeRef} className={styles.marquee}>
        <div ref={trackRef} className={styles.track}>
          {copy(false)}
          {copy(true)}
        </div>
      </div>

      <button
        type="button"
        className={`${styles.arrow} ${styles.arrowPrev}`}
        onClick={() => step(-1)}
        aria-label="Show earlier photos"
      >
        ‹
      </button>
      <button
        type="button"
        className={`${styles.arrow} ${styles.arrowNext}`}
        onClick={() => step(1)}
        aria-label="Show later photos"
      >
        ›
      </button>
    </div>
  )
}
