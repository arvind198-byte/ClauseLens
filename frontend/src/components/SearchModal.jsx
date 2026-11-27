import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useChatContext } from '../context/ChatContext.jsx'
import styles from './SearchModal.module.css'

export default function SearchModal({ onClose }) {
  const navigate = useNavigate()
  const { chats, openChat } = useChatContext()
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return chats
    return chats.filter((c) => (c.title || '').toLowerCase().includes(q) || (c.source_name || '').toLowerCase().includes(q))
  }, [chats, query])

  async function handleSelect(chatId) {
    await openChat(chatId)
    navigate(`/chat/${chatId}`)
    onClose()
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.searchHeader}>
          <svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="7" cy="7" r="4.5" />
            <line x1="10.5" y1="10.5" x2="14" y2="14" />
          </svg>
          <input
            autoFocus
            type="text"
            className={styles.input}
            placeholder="Search conversations by title or document name..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <span className={styles.badge}>ESC to close</span>
        </div>

        <div className={styles.resultsList}>
          {filtered.length === 0 ? (
            <div className={styles.empty}>No matching conversations found.</div>
          ) : (
            filtered.map((chat) => (
              <button
                key={chat.id}
                type="button"
                className={styles.item}
                onClick={() => handleSelect(chat.id)}
              >
                <div className={styles.itemLeft}>
                  <span className={styles.chatIcon}>💬</span>
                  <div className={styles.itemText}>
                    <span className={styles.itemTitle}>{chat.title || 'Untitled chat'}</span>
                    {chat.source_name && <span className={styles.itemSub}>{chat.source_name}</span>}
                  </div>
                </div>
                {chat.risk_level && (
                  <span className={`${styles.riskBadge} ${styles[chat.risk_level] || ''}`}>
                    {chat.risk_level.toUpperCase()}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
