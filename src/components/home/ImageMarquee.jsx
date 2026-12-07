/**
 * ImageMarquee.jsx
 *
 * Endless, auto-scrolling strip of every photo on the site, in a new random
 * order on each page load. Each photo links to the page it belongs to. The
 * arrow buttons (shown while the mouse is over the strip) push it back or
 * ahead; the strip keeps creeping forward the whole time and never stops.
 * On touch screens the arrows are hidden and a finger drags the strip
 * instead: it pauses under the finger, glides on after a flick, then
 * carries on drifting. On desktop the photos are split into two rows that
 * move together; on phones (useIsMobile) they all sit in one row.
 *
 * The photo list comes from the image-manifest plugin in vite.config.js,
 * which scans public/assets/images at build time, so nothing here lists
 * images by hand.
 *
 * Motion: each row's photos are rendered twice in a row, so shifting the
 * row by exactly one copy's width looks identical. Every animation frame
 * each row moves left at a constant speed, plus a share of any distance still
 * owed from arrow clicks or a flick (eased out, so they glide and stack),
 * plus however far a dragging finger moved, and each row's position wraps
 * within its own copy's width. That is done in JS, not as a CSS
 * animation, because a CSS animation can't be shifted mid-run without a
 * visible jump.
 *
 * Loading: photos aren't lazy-loaded one by one, since a lazy image that
 * slides in sideways could stay blank until something (like a mouse move)
 * made the browser check it again. Instead the whole strip is watched (it
 * only moves when the page scrolls), and every photo starts loading once it
 * gets near the screen.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import images from 'virtual:image-manifest'
import { getPageMeta, notFoundMeta } from '../../data/pageMeta.js'
import useIsMobile from '../../hooks/useIsMobile.js'
import styles from './ImageMarquee.module.css'

// Seconds to scroll the length of one row-height. At desktop's 180px rows
// that is about 50px a second.
const SECONDS_PER_HEIGHT = 3.6

// One arrow click moves the strip by this share of its visible width...
const ARROW_STEP = 0.6
// ...gliding there with this time constant in seconds (about 95% of the
// way after three of them).
const ARROW_EASE = 0.15

// After a flick the strip keeps the finger's speed and slows down with this
// time constant, travelling speed x FLING_EASE further.
const FLING_EASE = 0.35
// A touch that moves less than this many px is a tap on the photo, not a swipe.
const TAP_SLOP = 8

// How far below (or above) the screen the strip starts loading its photos.
const LOAD_MARGIN = '800px 0px'

// Rows on desktop; phones always get one.
const DESKTOP_ROWS = 2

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

// Deals photos (in order) into rows, each to whichever row is shortest so
// far, so the rows come out about equally long.
function splitIntoRows(list, count) {
  const rows = Array.from({ length: count }, () => ({ items: [], width: 0 }))
  for (const img of list) {
    const row = rows.reduce((a, b) => (b.width < a.width ? b : a))
    row.items.push(img)
    row.width += img.width / img.height
  }
  return rows.map((row) => row.items)
}

export default function ImageMarquee() {
  // Shuffled once per mount; a folder with no matching route is dropped
  // rather than linking to the 404 page.
  const [order] = useState(() =>
    shuffled(images.filter((img) => getPageMeta(img.to) !== notFoundMeta)))

  const isMobile = useIsMobile()
  const rows = useMemo(
    () => (isMobile ? [order] : splitIntoRows(order, DESKTOP_ROWS)),
    [order, isMobile],
  )

  const marqueeRef = useRef(null)
  // One track per row; read by the animation loop every frame.
  const trackRefs = useRef([])
  trackRefs.current.length = rows.length
  // Distance in px still to travel from arrow clicks; positive moves the
  // strip right (back to photos that already went by).
  const owedRef = useRef(0)
  const easeRef = useRef(ARROW_EASE)
  // The current touch drag: finger position, its speed in px/s, distance
  // moved but not yet applied to the strip, and whether it became a swipe.
  const dragRef = useRef({ id: null, x: 0, t: 0, speed: 0, pending: 0, total: 0, swiped: false })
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
    // With reduced motion the strip only moves when an arrow is clicked.
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const offsets = []                           // per row, in px
    let last = performance.now()
    let frame

    const tick = (now) => {
      // Capped so a frame after a backgrounded tab doesn't leap ahead.
      const dt = Math.min((now - last) / 1000, 0.1)
      last = now

      const tracks = trackRefs.current
      const rowHeight = tracks[0]?.offsetHeight ?? 0
      const drag = dragRef.current
      const held = drag.id !== null
      const drift = held || reduceMotion.matches ? 0 : (rowHeight / SECONDS_PER_HEIGHT) * dt
      const glide = owedRef.current * (1 - Math.exp(-dt / easeRef.current))
      owedRef.current -= glide
      const move = glide - drift + drag.pending
      drag.pending = 0

      tracks.forEach((track, i) => {
        if (!track) return
        const loop = track.offsetWidth / 2         // one copy, gap included
        let offset = (offsets[i] ?? 0) + move
        if (loop > 0) offset = ((offset % loop) - loop) % loop   // keep in (-loop, 0]
        offsets[i] = offset
        track.style.transform = `translate3d(${offset}px, 0, 0)`
      })
      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [])

  // direction: -1 = back (left arrow), +1 = ahead (right arrow)
  const step = (direction) => {
    const width = marqueeRef.current?.clientWidth ?? 0
    easeRef.current = ARROW_EASE
    owedRef.current -= direction * width * ARROW_STEP
  }

  // Touch dragging. The strip has touch-action: pan-y, so a vertical swipe
  // still scrolls the page (and cancels the drag); sideways moves land here.
  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse' || dragRef.current.id !== null) return
    owedRef.current = 0                          // catch a gliding strip
    dragRef.current = { id: e.pointerId, x: e.clientX, t: e.timeStamp, speed: 0, pending: 0, total: 0, swiped: false }
  }

  const onPointerMove = (e) => {
    const drag = dragRef.current
    if (e.pointerId !== drag.id) return
    const dx = e.clientX - drag.x
    const dt = (e.timeStamp - drag.t) / 1000
    if (dt > 0) drag.speed = 0.8 * (dx / dt) + 0.2 * drag.speed
    drag.x = e.clientX
    drag.t = e.timeStamp
    drag.pending += dx
    drag.total += Math.abs(dx)
    if (drag.total > TAP_SLOP) drag.swiped = true
  }

  const onPointerEnd = (e) => {
    const drag = dragRef.current
    if (e.pointerId !== drag.id) return
    // A finger that stopped before lifting shouldn't fling.
    const speed = e.timeStamp - drag.t > 100 ? 0 : drag.speed
    easeRef.current = FLING_EASE
    owedRef.current = speed * FLING_EASE
    drag.id = null
  }

  // A swipe that ends on a photo would otherwise also count as a tap on it.
  const onClickCapture = (e) => {
    if (!dragRef.current.swiped) return
    dragRef.current.swiped = false
    e.preventDefault()
    e.stopPropagation()
  }

  if (order.length === 0) return null

  const copy = (row, hidden) => (
    <div className={styles.group} aria-hidden={hidden || undefined}>
      {row.map((img) => (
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
      <div
        ref={marqueeRef}
        className={styles.marquee}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClickCapture={onClickCapture}
      >
        {rows.map((row, i) => (
          <div key={i} ref={(el) => { trackRefs.current[i] = el }} className={styles.track}>
            {copy(row, false)}
            {copy(row, true)}
          </div>
        ))}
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
