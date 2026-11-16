/**
 * featureLayout.js
 *
 * Layout math behind FeatureGrid: one large "main" item, shown at its own
 * natural aspect ratio at the top-left, plus `n` small tiles packed around
 * it with no holes and no ragged right edge. Tiles may sit to the right of
 * or below the main item, never to its left.
 *
 * Every candidate layout below is gap-free by construction. The function
 * scores each one (see COST) and returns the cheapest, so the grid
 * re-chooses its shape as the container width changes. Near-ties go to the
 * layout that makes earlier tiles bigger (see pickStable), so the choice
 * doesn't flicker between equally good options.
 *
 *   A. Uniform grid — `q` equal columns, every tile the same box. The main
 *      item spans `j` columns by `k` rows at the top-left; tiles fill the
 *      other cells row-major, first beside the main item, then in full
 *      rows below it. Valid when the cells beside the main item are all
 *      filled ((q-j)·k <= n) and the last row is full ((j·k + n) % q === 0).
 *      The tile height is solved so the main item's box matches its
 *      natural ratio exactly. Perfectly aligned columns, but rigid.
 *   R. Rows — the tiles split into rows of any lengths. The first `s` rows
 *      sit beside the main item (their width is solved so they end exactly
 *      level with its bottom edge); the rest run full width below it. With
 *      s = 0 the main item is full width on top. Tiles share one box within
 *      a row, but each row has its own box shape and so its own size: tiles
 *      may differ in size between rows.
 *
 * Tile sizes may differ (R), but the spread is penalised (COST.sizeSpread,
 * on the largest vs smallest tile), so they stay roughly alike.
 *
 * Tile box shapes stay within [TILE_RATIO_MIN, TILE_RATIO_MAX]. When a
 * family-A layout needs a shape outside that range, the tile ratio is
 * clamped and the main item's box drifts off its natural ratio instead
 * (heavily penalised; MediaFrame crops/letterboxes the media to fit).
 *
 * Fitting media to boxes: a box the wrong shape crops the media
 * (COST.crop); for a tile with a maximumCutoffRatio, cropping stops at
 * that limit and the rest shows as black bars, charged per tile at the
 * much higher COST.bars.
 *
 * Which tile goes in which row (R): data order, row-major — except that a
 * tile with a maximumCutoffRatio may swap rows with another tile when that
 * lowers the cost, so wide letterboxed media moves to the wider boxes and
 * tall letterboxed media to the taller ones. Within a row tiles keep their
 * data order.
 *
 * Pure function: no DOM, no React.
 *
 * @param {object} opts
 * @param {number} opts.width      container width, px
 * @param {number} opts.gap        gap between items, px
 * @param {number} opts.mainRatio  main item's natural width/height
 * @param {number} opts.scale      target linear size of main vs a typical
 *                                 tile, i.e. sqrt(mainArea / tileArea)
 * @param {number} opts.n          number of small tiles
 * @param {number[]} [opts.tileRatios]  each tile's media natural
 *                                 width/height, where known. Box shapes are
 *                                 fitted to these (less cropping).
 * @param {number[]} [opts.tileCutoffs]  each tile's maximumCutoffRatio
 *                                 (0-1, default 1 = always crop to fill).
 * @param {number} [opts.tileRatio]  preferred tile width/height; when set,
 *                                 it overrides tileRatios. With neither,
 *                                 4/3 is preferred.
 * @returns {{
 *   main: Rect, tiles: Rect[], order: number[], height: number,
 *   meta: { family: 'A'|'R', q?: number, j?: number, k?: number, rows?: number[], side?: number, tileRatios: number[], cost: number }
 * } | null}  null when width isn't known yet. Rect = { x, y, w, h };
 *            tiles[i] is tile i's box (input order), and `order` lists the
 *            tile indices in visual (row-major) order.
 */

export const TILE_RATIO_MIN = 0.75
export const TILE_RATIO_MAX = 1.8

const DEFAULT_TILE_RATIO = 4 / 3
const MAX_COLUMNS = 8       // tiles per row (and columns in A)
const MAX_MAIN_ROWS = 6     // A: rows the main item spans
const MAX_SIDE_ROWS = 4     // R: tile rows beside the main item
const MAX_ROWS = 6          // R: tile rows in total
const RATIO_STEPS = 12      // R: row shapes tried, as an even log sweep of the range
const MAX_PASSES = 20       // R: local-search passes (it normally settles in 2-4)
const REFINE_TOP = 40       // R: refine at most this many starting arrangements...
const REFINE_MARGIN = 4     // ...and only those within this cost of the best start
const TIE_TOLERANCE = 0.05  // layouts within this cost of the best count as tied (see pickStable)
const SIZE_TOLERANCE = 0.03 // tile sizes within 3% count as equal when settling a tie
const EPS = 1e-9

// Scoring. Each term is a log-distance from the ideal (so 2x too big and
// 2x too small cost the same), times a weight.
const COST = {
  mainRatio: 20,          // main box vs its natural ratio — keep it undistorted
  scale: 3,               // main size vs the typical tile, vs the requested scale
  crop: 2,                // average cropping of tile media by its box
  bars: 4,                // black bars (maximumCutoffRatio tiles), summed per tile
  sizeSpread: 4,          // largest tile vs smallest tile (linear size); 1.25x apart costs ~0.9
  tileWidth: 1,           // average tile width vs PREFERRED_TILE_WIDTH
  tooNarrow: 10,          // extra, per log-unit the narrowest tile is below MIN_TILE_WIDTH
  notFeatured: 15,        // extra, per log-unit of scale below MIN_SCALE
  tooTall: 3,             // per log-unit of main height above MAX_MAIN_HEIGHT
  stacked: 0.25,          // flat cost for main-on-top layouts, so side-by-side wins when it fits
  perRow: 0.01,           // tie-breaker: fewer rows
}
const PREFERRED_TILE_WIDTH = 260
const MIN_TILE_WIDTH = 140
const MIN_SCALE = 1.3       // below this the main item no longer reads as the feature
const MAX_MAIN_HEIGHT = 720

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const clampRatio = (r) => clamp(r, TILE_RATIO_MIN, TILE_RATIO_MAX)
const absLog = (a, b) => Math.abs(Math.log(a / b))
const geomean = (xs) => Math.exp(xs.reduce((s, x) => s + Math.log(x), 0) / xs.length)
const byIndex = (a, b) => a - b

// Cost of showing the given tiles in boxes of ratio `r`, as it enters the
// score: each tile's mismatch (log-distance between box and media) is
// cropped up to its maximumCutoffRatio, and the rest is black bars.
function fitCost(r, members, tiles) {
  let cost = 0
  for (const i of members) {
    const { pref, cut } = tiles[i]
    const d = absLog(r, pref)
    const limit = cut < 1 ? -Math.log(1 - cut) : Infinity
    cost += (COST.crop * Math.min(d, limit)) / tiles.length
    if (d > limit) cost += COST.bars * (d - limit)
  }
  return cost
}

// Row shapes worth trying for a tile: its own ratio and, with a cutoff,
// the shapes at which bars just begin.
function breakpoints({ pref, cut }) {
  return cut < 1 ? [pref, pref * (1 - cut), pref / (1 - cut)] : [pref]
}

// The box ratio that best fits one row's media alone. fitCost is piecewise
// linear in log(r), so the minimum is at a breakpoint or a range limit; on
// a flat stretch, the shape nearest the row's typical (geometric mean) wins.
function fitRow(members, tiles) {
  const typical = clampRatio(geomean(members.map((i) => tiles[i].pref)))
  const cands = [typical, TILE_RATIO_MIN, TILE_RATIO_MAX, ...members.flatMap((i) => breakpoints(tiles[i]))]
  let best = null
  for (const c of cands) {
    const r = clampRatio(c)
    const cost = fitCost(r, members, tiles)
    const tie = absLog(r, typical)
    if (!best || cost < best.cost - EPS || (cost < best.cost + EPS && tie < best.tie)) best = { r, cost, tie }
  }
  return best
}

// Tile placement in R. Only letterboxable tiles (cut < 1) have a real
// preference for a row, so only they are placed: `placement` maps each to
// a row index. Every other tile fills the remaining slots in data order,
// row-major, so tiles without a preference never trade places among
// themselves. Returns each row's members (sorted), or null if more tiles
// are placed in a row than it holds.
function arrange(counts, placement, n) {
  const rows = counts.map(() => [])
  for (const [t, k] of placement) rows[k].push(t)
  if (rows.some((row, k) => row.length > counts[k])) return null
  let next = 0
  const free = Array.from({ length: n }, (_, i) => i).filter((i) => !placement.has(i))
  rows.forEach((row, k) => {
    while (row.length < counts[k]) row.push(free[next++])
    row.sort(byIndex)
  })
  return rows
}

// Placement with every letterboxable tile in its plain data-order row.
function dataOrderPlacement(counts, letterboxable) {
  const rowOf = counts.flatMap((m, row) => Array(m).fill(row))
  return new Map(letterboxable.map((t) => [t, rowOf[t]]))
}

// Placements one step from `placement`: one letterboxable tile moved to
// another row, or two in different rows swapped.
function neighbourPlacements(placement, rowCount) {
  const out = []
  const entries = [...placement]
  for (const [t, k] of entries) {
    for (let j = 0; j < rowCount; j++) if (j !== k) out.push(new Map(placement).set(t, j))
  }
  for (let a = 0; a < entries.length; a++) {
    for (let b = a + 1; b < entries.length; b++) {
      const [ta, ka] = entries[a]
      const [tb, kb] = entries[b]
      if (ka !== kb) out.push(new Map(placement).set(ta, kb).set(tb, ka))
    }
  }
  return out
}

// Rows of the given lengths, each shaped to fit its media, with the
// letterboxable tiles moved between rows while that lowers the total fit
// cost. A starting point for the full search in rowCandidates.
function fittedRows(counts, tiles, letterboxable) {
  const build = (placement) => {
    const members = arrange(counts, placement, tiles.length)
    if (!members) return null
    const rows = members.map((m) => ({ members: m, ...fitRow(m, tiles) }))
    return { placement, rows, cost: rows.reduce((s, row) => s + row.cost, 0) }
  }

  let best = build(dataOrderPlacement(counts, letterboxable))
  for (let improved = letterboxable.length > 0 && counts.length > 1; improved;) {
    improved = false
    for (const placement of neighbourPlacements(best.placement, counts.length)) {
      const next = build(placement)
      if (next && next.cost < best.cost - EPS) { best = next; improved = true }
    }
  }
  return { placement: best.placement, rows: best.rows.map(({ members, r }) => ({ members, r })) }
}

function score({ main, rects, fit, mainRatio, scale, rows, stacked }) {
  let cost = COST.mainRatio * absLog(main.w / main.h, mainRatio)
  if (rects.length > 0) {
    const sizes = rects.map((t) => Math.sqrt(t.w * t.h))
    const actualScale = Math.sqrt(main.w * main.h) / geomean(sizes)
    cost += COST.scale * absLog(actualScale, scale)
    if (actualScale < MIN_SCALE) cost += COST.notFeatured * absLog(actualScale, MIN_SCALE)
    cost += fit
    cost += COST.sizeSpread * Math.log(Math.max(...sizes) / Math.min(...sizes))
    cost += COST.tileWidth * rects.reduce((s, t) => s + absLog(t.w, PREFERRED_TILE_WIDTH), 0) / rects.length
    const narrowest = Math.min(...rects.map((t) => t.w))
    if (narrowest < MIN_TILE_WIDTH) cost += COST.tooNarrow * absLog(narrowest, MIN_TILE_WIDTH)
  }
  if (main.h > MAX_MAIN_HEIGHT) cost += COST.tooTall * absLog(main.h, MAX_MAIN_HEIGHT)
  if (stacked) cost += COST.stacked
  cost += COST.perRow * rows
  return cost
}

// A: uniform q-column grid, main spans j × k cells.
function uniformCandidates({ width: W, gap: g, mainRatio, scale, tiles }, out) {
  const n = tiles.length
  const all = tiles.map((_, i) => i)
  for (let q = 2; q <= MAX_COLUMNS; q++) {
    const colW = (W - (q - 1) * g) / q
    if (colW <= 0) break
    for (let j = 1; j < q; j++) {
      for (let k = 1; k <= MAX_MAIN_ROWS; k++) {
        if ((q - j) * k > n) break                 // cells beside main can't all be filled
        if ((j * k + n) % q !== 0) continue        // last row wouldn't be full

        const mainW = j * colW + (j - 1) * g
        // Tile height that gives the main box its natural ratio exactly...
        const idealH = (mainW / mainRatio - (k - 1) * g) / k
        // ...unless that pushes the tile shape out of bounds.
        const r = clampRatio(idealH > 0 ? colW / idealH : Infinity)
        const tileH = colW / r
        const mainH = k * tileH + (k - 1) * g
        const rowCount = (j * k + n) / q

        const main = { x: 0, y: 0, w: mainW, h: mainH }
        const rects = []
        for (let row = 0; row < rowCount; row++) {
          for (let col = 0; col < q; col++) {
            if (row < k && col < j) continue       // under the main item
            rects.push({ x: col * (colW + g), y: row * (tileH + g), w: colW, h: tileH })
          }
        }
        const fit = fitCost(r, all, tiles)

        out.push({
          cost: score({ main, rects, fit, mainRatio, scale, rows: rowCount, stacked: false }),
          meta: { family: 'A', q, j, k, tileRatios: [r] },
          build: () => ({ main, tiles: rects, order: all, height: rowCount * tileH + (rowCount - 1) * g }),
        })
      }
    }
  }
}

// All ways to write n as an ordered sum of row lengths (1..MAX_COLUMNS),
// with at most MAX_ROWS rows.
function compositions(n) {
  const out = []
  const walk = (left, acc) => {
    if (left === 0) { out.push(acc); return }
    if (acc.length >= MAX_ROWS) return
    for (let m = 1; m <= Math.min(left, MAX_COLUMNS); m++) walk(left - m, [...acc, m])
  }
  walk(n, [])
  return out
}

// R geometry: rows [{ members, r }], the first `s` beside the main item.
// Returns null if anything would have no width.
function placeRows(rows, s, { width: W, gap: g, mainRatio, tiles }) {
  // Beside the main item: mainW + g + sideW = W, and the side rows'
  // heights (each (sideW - (m-1)·g) / (m·r)) plus gaps sum to
  // mainW / mainRatio. Linear in mainW.
  let mainW = W
  if (s > 0) {
    let a = 0
    let b = 0
    for (let i = 0; i < s; i++) {
      const m = rows[i].members.length
      a += 1 / (m * rows[i].r)
      b += ((m - 1) * g) / (m * rows[i].r)
    }
    mainW = ((W - g) * a - b + (s - 1) * g) / (1 / mainRatio + a)
  }
  if (mainW <= 0) return null
  const mainH = mainW / mainRatio
  const sideW = W - g - mainW

  const rects = new Array(tiles.length)
  const order = []
  let y = 0
  for (let i = 0; i < rows.length; i++) {
    if (i === s) y = mainH + g                     // first row below the main item
    const { members, r } = rows[i]
    const beside = i < s
    const m = members.length
    const w = ((beside ? sideW : W) - (m - 1) * g) / m
    if (w <= 0) return null
    const h = w / r
    members.forEach((t, col) => {
      rects[t] = { x: (beside ? mainW + g : 0) + col * (w + g), y, w, h }
      order.push(t)
    })
    y += h + g
  }
  return {
    main: { x: 0, y: 0, w: mainW, h: mainH },
    tiles: rects,
    order,
    height: rows.length > s ? y - g : mainH,
  }
}

function evaluateRows(rows, s, ctx) {
  const placed = placeRows(rows, s, ctx)
  if (!placed) return null
  const fit = rows.reduce((sum, { members, r }) => sum + fitCost(r, members, ctx.tiles), 0)
  const cost = score({
    main: placed.main, rects: placed.tiles, fit, mainRatio: ctx.mainRatio, scale: ctx.scale,
    rows: rows.length - s + 1, stacked: s === 0,
  })
  return { rows, placed, cost }
}

// Local search from a starting arrangement: re-shape one row at a time, or
// move a letterboxable tile to another row (see arrange), keeping any
// change that lowers the cost, until nothing does.
function refineRows(start, s, ctx) {
  let best = start
  const attempt = (rows, placement) => {
    const e = evaluateRows(rows, s, ctx)
    if (e && e.cost < best.cost - EPS) { best = { ...e, placement }; return true }
    return false
  }
  const counts = best.rows.map((row) => row.members.length)

  for (let pass = 0, improved = true; improved && pass < MAX_PASSES; pass++) {
    improved = false
    for (let i = 0; i < best.rows.length; i++) {
      for (const r of ctx.shapes) {
        if (r === best.rows[i].r) continue
        if (attempt(best.rows.map((row, k) => (k === i ? { ...row, r } : row)), best.placement)) {
          improved = true
          continue
        }
        // A new shape may only pay off once a letterboxed tile it doesn't
        // suit has left the row, so also try both in one step.
        for (const [t, k] of [...best.placement]) {
          if (k !== i) continue
          for (let j = 0; j < counts.length; j++) {
            if (j === i) continue
            const placement = new Map(best.placement).set(t, j)
            const members = arrange(counts, placement, ctx.tiles.length)
            if (!members) continue
            const rows = members.map((m, kk) => ({ members: m, r: kk === i ? r : best.rows[kk].r }))
            if (attempt(rows, placement)) improved = true
          }
        }
      }
    }
    for (const placement of neighbourPlacements(best.placement, counts.length)) {
      const members = arrange(counts, placement, ctx.tiles.length)
      if (members && attempt(members.map((m, k) => ({ members: m, r: best.rows[k].r })), placement)) improved = true
    }
  }
  return best
}

// R: for each split into rows and each number of rows beside the main
// item, start from the best of (rows fitted to their media; every row one
// shared shape). Only the most promising of those get refined — the
// search is the slow part, and these limits matched an exhaustive refine
// on every test case while running ~5x faster.
function rowCandidates(ctx, out) {
  const n = ctx.tiles.length
  const push = ({ rows, placed, cost }, s) => out.push({
    cost,
    meta: { family: 'R', rows: rows.map((row) => row.members.length), side: s, tileRatios: rows.map((row) => row.r) },
    build: () => placed,
  })

  if (n === 0) { push(evaluateRows([], 0, ctx), 0); return }

  const starts = []
  for (const counts of compositions(n)) {
    let next = 0
    const plain = counts.map((m) => Array.from({ length: m }, () => next++))
    const plainPlacement = dataOrderPlacement(counts, ctx.letterboxable)
    const shapings = [
      fittedRows(counts, ctx.tiles, ctx.letterboxable),
      ...ctx.shapes.map((r) => ({ placement: plainPlacement, rows: plain.map((members) => ({ members, r })) })),
    ]

    for (let s = 0; s <= Math.min(counts.length, MAX_SIDE_ROWS); s++) {
      let best = null
      for (const { rows, placement } of shapings) {
        const e = evaluateRows(rows, s, ctx)
        if (e && (!best || e.cost < best.cost)) best = { ...e, placement }
      }
      if (best) starts.push({ start: best, s })
    }
  }

  starts.sort((a, b) => a.start.cost - b.start.cost)
  starts.forEach(({ start, s }, i) => {
    const promising = i < REFINE_TOP && start.cost < starts[0].start.cost + REFINE_MARGIN
    push(promising ? refineRows(start, s, ctx) : start, s)
  })
}

export function layoutFeatureGrid({ width, gap, mainRatio, scale, n, tileRatios, tileCutoffs, tileRatio }) {
  if (!width || width <= 0 || !mainRatio) return null

  const tiles = Array.from({ length: n }, (_, i) => ({
    pref: tileRatio ?? tileRatios?.[i] ?? DEFAULT_TILE_RATIO,
    cut: tileCutoffs?.[i] ?? 1,
  }))
  // Row shapes the search may pick: an even sweep of the range, plus each
  // tile's own breakpoints (so e.g. "just short of bars" is reachable).
  const shapes = new Set(Array.from({ length: RATIO_STEPS + 1 }, (_, s) =>
    TILE_RATIO_MIN * (TILE_RATIO_MAX / TILE_RATIO_MIN) ** (s / RATIO_STEPS)))
  for (const t of tiles) for (const p of breakpoints(t)) shapes.add(clampRatio(p))

  const ctx = {
    width, gap, mainRatio, scale, tiles,
    shapes: [...shapes],
    letterboxable: tiles.flatMap((t, i) => (t.cut < 1 ? [i] : [])),
  }

  const candidates = []
  uniformCandidates(ctx, candidates)
  rowCandidates(ctx, candidates)

  const best = pickStable(candidates)
  return { ...best.placed, meta: { ...best.meta, cost: best.cost } }
}

// The cheapest candidate — except that near-ties (within TIE_TOLERANCE)
// are settled by a fixed preference instead of by noise, so which tile is
// the big one doesn't flip back and forth as the width changes. Mirror
// layouts (e.g. big tile in the top row vs the bottom row) often tie
// exactly. Preference: compare tile sizes (relative to the typical tile)
// in data order; the first tile that differs by more than SIZE_TOLERANCE
// decides, the bigger one winning — earlier images get the emphasis.
function pickStable(candidates) {
  let cheapest = candidates[0]
  for (const cand of candidates) if (cand.cost < cheapest.cost) cheapest = cand

  const near = candidates
    .filter((cand) => cand.cost <= cheapest.cost + TIE_TOLERANCE)
    .map((cand) => {
      const placed = cand.build()
      const sizes = placed.tiles.map((t) => Math.sqrt(t.w * t.h))
      const typical = sizes.length ? geomean(sizes) : 1
      return { ...cand, placed, relSizes: sizes.map((s) => s / typical) }
    })

  const prefer = (a, b) => {
    for (let i = 0; i < a.relSizes.length; i++) {
      if (absLog(a.relSizes[i], b.relSizes[i]) > Math.log(1 + SIZE_TOLERANCE)) {
        return a.relSizes[i] > b.relSizes[i] ? a : b
      }
    }
    return a.cost <= b.cost ? a : b
  }
  return near.reduce(prefer)
}
