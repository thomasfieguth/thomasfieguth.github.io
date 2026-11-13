import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

// How long to keep looking for the target before giving up — covers the
// lazy-loaded page chunk arriving after the navigation.
const MAX_WAIT_MS = 3000

/**
 * ScrollToHash
 *
 * React Router doesn't scroll to a URL's #hash on client-side navigation,
 * so a link like /projects/woodworking#globe (from the Home page's
 * featured projects) would otherwise land wherever the page happened to
 * be scrolled. On every navigation with a hash, this waits for the element
 * with that id to exist — the destination page is code-split, so it may
 * not be rendered yet — then scrolls it into view (smoothly, via the
 * global scroll-behavior in index.css; sections clear the fixed navbar via
 * scroll-margin-top).
 *
 * Keyed on location.key so clicking the same link again re-scrolls.
 */
export default function ScrollToHash() {
  const { hash, key } = useLocation()

  useEffect(() => {
    if (!hash) return
    const id = decodeURIComponent(hash.slice(1))
    const start = performance.now()
    let frame

    const tryScroll = () => {
      const el = document.getElementById(id)
      if (el) {
        el.scrollIntoView({ block: 'start' })
      } else if (performance.now() - start < MAX_WAIT_MS) {
        frame = requestAnimationFrame(tryScroll)
      }
    }

    tryScroll()
    return () => cancelAnimationFrame(frame)
  }, [hash, key])

  return null
}
