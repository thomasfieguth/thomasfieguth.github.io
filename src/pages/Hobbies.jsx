import Hero from '../components/Hero.jsx'
import FeatureGrid from '../components/grids/FeatureGrid.jsx'
import RichText from '../components/RichText.jsx'
import hobbies from '../data/hobbies.js'
import styles from './Hobbies.module.css'

/**
 * Hobbies
 *
 * One section per hobby (see hobbies.js): title, a short paragraph, then a
 * FeatureGrid of labelled images (one large main image plus packed tiles).
 * Deliberately lighter than the project pages: no skills, dates or
 * side-by-side media/description split.
 */
export default function Hobbies() {
  return (
    <div className={styles.page}>
      <Hero title="Hobbies" image="/assets/images/hero/hobbies.jpg" />

      {hobbies.map((hobby) => (
        <section key={hobby.id} id={hobby.id} className={styles.section}>
          <h2 className={styles.title}>{hobby.title}</h2>
          <RichText text={hobby.description} className={styles.description} />
          <FeatureGrid items={hobby.images} tileRatio={hobby.tileRatio} />
        </section>
      ))}
    </div>
  )
}
