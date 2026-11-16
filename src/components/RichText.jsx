import styles from './RichText.module.css'

// Renders **bold** spans (used for short lead-ins like "**Problem:**")
// inside an otherwise plain line of text.
function renderInline(text) {
  return text.split(/\*\*(.+?)\*\*/g).map((part, i) =>
    i % 2 === 1 ? <strong key={i}>{part}</strong> : part
  )
}

// Splits text on newlines into blocks. Plain lines become paragraphs; runs
// of consecutive lines starting with "- " are grouped into a single
// bulleted list.
function parseBlocks(text) {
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
 * RichText
 *
 * The site's lightweight text format for data-file descriptions:
 *   '\n'        starts a new paragraph
 *   '- '        at the start of a line makes a bullet (consecutive bullet
 *               lines form one list)
 *   **bold**    inline bold, e.g. "**Problem:** ..."
 *
 * Props:
 *   text       string   required
 *   className  string?  extra class for the wrapper (layout, colour, etc.)
 */
export default function RichText({ text, className }) {
  if (!text) return null
  return (
    <div className={className ? `${styles.text} ${className}` : styles.text}>
      {parseBlocks(text).map((block, i) =>
        block.type === 'list' ? (
          <ul key={i}>
            {block.items.map((item, j) => <li key={j}>{renderInline(item)}</li>)}
          </ul>
        ) : (
          <p key={i}>{renderInline(block.text)}</p>
        )
      )}
    </div>
  )
}
