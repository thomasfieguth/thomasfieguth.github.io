import ManualGrid from '../grids/ManualGrid.jsx'
import styles from './ProjectSection.module.css'

const DEFAULT_GRID_WIDTH = 0.55

// Renders **bold** spans (used for short lead-ins like "**Problem:**")
// inside an otherwise plain line of text.
function renderInline(text) {
  return text.split(/\*\*(.+?)\*\*/g).map((part, i) =>
    i % 2 === 1 ? <strong key={i}>{part}</strong> : part
  )
}

// Splits a description on newlines into blocks. Plain lines become
// paragraphs; runs of consecutive lines starting with "- " are grouped into
// a single bulleted list.
function parseDescription(text) {
  const blocks = []
  for (const line of text.split('\n').map((l) => l.trim()).filter(Boolean)) {
    if (line.startsWith('- ')) {
      const prev = blocks[blocks.length - 1]
      const item = line.slice(2)
      if (prev?.type === 'list') prev.items.push(item)
      else blocks.push({ type: 'list', items: [item] })
    } else {
      blocks.push({ type: 'paragraph', text: line })
    }
  }
  return blocks
}

/**
 * ProjectSection
 *
 * Every project renders in the same fixed order: title (with the date
 * just to its right, wrapping below on narrow screens), a one-line
 * "A · B · C" skills caption,
 * then a row pairing the media grid (left) with the description (right).
 * `project.gridWidth` (0..1, fraction of the row's width) sets the split;
 * defaults to DEFAULT_GRID_WIDTH. `project.layout: 'stacked'` instead puts
 * the media full width above the description, for a wide image (like a
 * screenshot) that would be unreadably small in a side column. Projects
 * with no media (project.media is empty) skip the grid column entirely
 * rather than leaving a blank box.
 */
export default function ProjectSection({ project }) {
  const hasMedia = project.media?.length > 0
  const isStacked = project.layout === 'stacked'
  const gridWidth = isStacked ? 1 : (project.gridWidth ?? DEFAULT_GRID_WIDTH)
  const blocks = project.description ? parseDescription(project.description) : []
  const description = blocks.map((block, i) =>
    block.type === 'list' ? (
      <ul key={i}>
        {block.items.map((item, j) => <li key={j}>{renderInline(item)}</li>)}
      </ul>
    ) : (
      <p key={i}>{renderInline(block.text)}</p>
    )
  )

  return (
    <section id={project.id} className={styles.section}>
      <header className={styles.header}>
        <h3 className={styles.title}>{project.title}</h3>
        {project.date && <p className={styles.date}>{project.date}</p>}
      </header>

      {project.skills?.length > 0 && (
        <ul className={styles.skills}>
          {project.skills.map((skill) => (
            <li key={skill} className={styles.skillTag}>{skill}</li>
          ))}
        </ul>
      )}

      {hasMedia ? (
        <div className={isStacked ? `${styles.body} ${styles.stacked}` : styles.body}>
          <div className={styles.media} style={{ '--grid-width': `${gridWidth * 100}%` }}>
            <ManualGrid items={project.media} />
          </div>
          <div className={styles.description}>{description}</div>
        </div>
      ) : (
        <div className={styles.description}>{description}</div>
      )}
    </section>
  )
}
