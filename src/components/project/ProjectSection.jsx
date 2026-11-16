import ManualGrid from '../grids/ManualGrid.jsx'
import RichText from '../RichText.jsx'
import styles from './ProjectSection.module.css'

const DEFAULT_GRID_WIDTH = 0.55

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
  const description = project.description ?? ''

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
          <RichText text={description} className={styles.description} />
        </div>
      ) : (
        <RichText text={description} className={styles.description} />
      )}
    </section>
  )
}
