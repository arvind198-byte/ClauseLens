import { useState, useRef, useEffect } from 'react'
import styles from './ExportMenu.module.css'

export default function ExportMenu({ title, messages }) {
  const [open, setOpen] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  function formatConversationText() {
    let output = `# ${title || 'ClauseLens Policy Conversation'}\n`
    output += `Exported on: ${new Date().toLocaleString()}\n\n`
    output += `---\n\n`
    messages.forEach((m) => {
      const sender = m.role === 'user' ? 'USER' : 'CLAUSELENS'
      output += `### ${sender}\n\n${m.content}\n\n`
    })
    return output
  }

  function downloadFile(content, filename, type) {
    const blob = new Blob([content], { type })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
    setOpen(false)
  }

  function exportMarkdown() {
    const text = formatConversationText()
    const filename = `${(title || 'clauselens-report').toLowerCase().replace(/[^a-z0-9]/g, '-')}.md`
    downloadFile(text, filename, 'text/markdown;charset=utf-8')
  }

  function exportText() {
    let plain = `${title || 'ClauseLens Policy Conversation'}\n`
    plain += `Exported on: ${new Date().toLocaleString()}\n\n=========================================\n\n`
    messages.forEach((m) => {
      const sender = m.role === 'user' ? 'YOU:' : 'CLAUSELENS:'
      plain += `${sender}\n${m.content}\n\n-----------------------------------------\n\n`
    })
    const filename = `${(title || 'clauselens-report').toLowerCase().replace(/[^a-z0-9]/g, '-')}.txt`
    downloadFile(plain, filename, 'text/plain;charset=utf-8')
  }

  function handlePrint() {
    setOpen(false)
    window.print()
  }

  return (
    <div className={styles.wrapper} ref={menuRef}>
      <button
        type="button"
        className={styles.exportBtn}
        onClick={() => setOpen(!open)}
        title="Export conversation"
      >
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2.5 10.5v3a1 1 0 001 1h9a1 1 0 001-1v-3" />
          <polyline points="5 5.5 8 2.5 11 5.5" />
          <line x1="8" y1="2.5" x2="8" y2="10.5" />
        </svg>
        Export
      </button>

      {open && (
        <div className={styles.menu}>
          <button type="button" className={styles.item} onClick={exportMarkdown}>
            <span>Export as Markdown (.md)</span>
          </button>
          <button type="button" className={styles.item} onClick={exportText}>
            <span>Export as Text (.txt)</span>
          </button>
          <div className={styles.divider} />
          <button type="button" className={styles.item} onClick={handlePrint}>
            <span>Print / Save as PDF</span>
          </button>
        </div>
      )}
    </div>
  )
}
