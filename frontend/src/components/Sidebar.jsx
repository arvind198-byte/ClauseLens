import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useChatContext } from '../context/ChatContext.jsx'
import styles from './Sidebar.module.css'

function formatTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export default function Sidebar() {
  const navigate = useNavigate()
  const location = useLocation()
  const {
    chats, activeChatId, loadingChats, creatingChat,
    sidebarOpen, setSidebarOpen, setSearchModalOpen,
    theme, toggleTheme,
    openChat, createChat, renameChat, deleteChat,
  } = useChatContext()

  const [editingId, setEditingId] = useState(null)
  const [editTitle, setEditTitle] = useState('')

  async function handleNewChat() {
    const created = await createChat()
    if (created) {
      navigate(`/chat/${created.id}`)
      setSidebarOpen(false)
    }
  }

  async function handleSelectChat(chatId) {
    if (editingId) return
    await openChat(chatId)
    navigate(`/chat/${chatId}`)
    setSidebarOpen(false)
  }

  function startRename(chat) {
    setEditingId(chat.id)
    setEditTitle(chat.title || '')
  }

  async function saveRename(chatId) {
    if (editingId) {
      await renameChat(chatId, editTitle)
      setEditingId(null)
    }
  }

  async function handleDeleteChat(e, chatId) {
    e.stopPropagation()
    await deleteChat(chatId)
  }

  const isAnalyzePage = location.pathname === '/analyze' || location.pathname === '/'
  const isComparePage = location.pathname === '/compare'

  return (
    <>
      {sidebarOpen && <div className={styles.overlay} onClick={() => setSidebarOpen(false)} />}

      <aside className={`${styles.sidebar} ${sidebarOpen ? styles.sidebarOpen : ''}`}>
        {/* Brand */}
        <div className={styles.brandRow}>
          <div className={styles.logoMark}>CL</div>
          <div className={styles.brandText}>
            <strong>ClauseLens</strong>
            <span>Policy clarity, without the legalese.</span>
          </div>
        </div>

        {/* Action Controls */}
        <button
          type="button"
          className={styles.newChatBtn}
          onClick={handleNewChat}
          disabled={creatingChat}
        >
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <line x1="8" y1="3" x2="8" y2="13" /><line x1="3" y1="8" x2="13" y2="8" />
          </svg>
          {creatingChat ? 'Creating…' : 'New chat'}
        </button>

        {/* Quick Search */}
        <button
          type="button"
          className={styles.searchBtn}
          onClick={() => setSearchModalOpen(true)}
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <circle cx="7" cy="7" r="4.5" />
            <line x1="10.5" y1="10.5" x2="14" y2="14" />
          </svg>
          <span>Search conversations</span>
          <span className={styles.kbdShortcut}>Ctrl K</span>
        </button>

        {/* Navigation items */}
        <div className={styles.navGroup}>
          <button
            type="button"
            className={`${styles.navBtn} ${isAnalyzePage ? styles.navBtnActive : ''}`}
            onClick={() => { navigate('/analyze'); setSidebarOpen(false) }}
          >
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2" y="2" width="12" height="12" rx="2" />
              <line x1="5" y1="5.5" x2="11" y2="5.5" /><line x1="5" y1="8" x2="11" y2="8" /><line x1="5" y1="10.5" x2="8.5" y2="10.5" />
            </svg>
            Analyze policy
          </button>

          <button
            type="button"
            className={`${styles.navBtn} ${isComparePage ? styles.navBtnActive : ''}`}
            onClick={() => { navigate('/compare'); setSidebarOpen(false) }}
          >
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <rect x="1.5" y="2" width="5.5" height="12" rx="1" />
              <rect x="9" y="2" width="5.5" height="12" rx="1" />
            </svg>
            Compare policies
          </button>
        </div>

        <div className={styles.divider} />

        {/* Conversations History */}
        <div className={styles.historyHeader}>
          <span>CONVERSATIONS</span>
          {loadingChats && <span className={styles.loadingDot} />}
        </div>

        <div className={styles.chatList}>
          {!loadingChats && chats.length === 0 && (
            <p className={styles.emptyMsg}>No conversations yet.<br />Analyze a policy to begin.</p>
          )}
          {chats.map((chat) => {
            const isActive = !isAnalyzePage && !isComparePage && String(activeChatId) === String(chat.id)
            const isEditing = editingId === chat.id

            return (
              <div
                key={chat.id}
                className={`${styles.chatItem} ${isActive ? styles.chatItemActive : ''}`}
              >
                {isEditing ? (
                  <form
                    className={styles.renameForm}
                    onSubmit={(e) => { e.preventDefault(); saveRename(chat.id) }}
                  >
                    <input
                      autoFocus
                      className={styles.renameInput}
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      onBlur={() => saveRename(chat.id)}
                    />
                  </form>
                ) : (
                  <button
                    type="button"
                    className={styles.chatSelectBtn}
                    onClick={() => handleSelectChat(chat.id)}
                    onDoubleClick={() => startRename(chat)}
                    title="Double-click to rename"
                  >
                    <span className={`${styles.riskDot} ${styles[chat.risk_level] || ''}`} />
                    <span className={styles.chatInfo}>
                      <span className={styles.chatTitle}>{chat.title || 'Untitled'}</span>
                      <span className={styles.chatDate}>{formatTime(chat.updated_at || chat.created_at)}</span>
                    </span>
                  </button>
                )}

                <div className={styles.itemActions}>
                  {!isEditing && (
                    <button
                      type="button"
                      className={styles.editBtn}
                      title="Rename"
                      onClick={() => startRename(chat)}
                    >
                      ✎
                    </button>
                  )}
                  <button
                    type="button"
                    className={styles.deleteBtn}
                    title="Delete conversation"
                    onClick={(e) => handleDeleteChat(e, chat.id)}
                  >
                    ×
                  </button>
                </div>
              </div>
            )
          })}
        </div>

        {/* Footer with theme toggle */}
        <div className={styles.footer}>
          <button
            type="button"
            className={styles.themeToggleBtn}
            onClick={toggleTheme}
            title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          >
            {theme === 'light' ? '🌙 Dark' : '☀️ Light'}
          </button>
          <div className={styles.devTag}>
            <span className={styles.statusDot} />
            <span>Local</span>
          </div>
        </div>
      </aside>
    </>
  )
}
