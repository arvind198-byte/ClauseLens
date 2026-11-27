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
    sidebarOpen, setSidebarOpen,
    openChat, createChat, deleteChat,
  } = useChatContext()

  async function handleNewChat() {
    const created = await createChat()
    if (created) {
      navigate(`/chat/${created.id}`)
      setSidebarOpen(false)
    }
  }

  async function handleSelectChat(chatId) {
    await openChat(chatId)
    navigate(`/chat/${chatId}`)
    setSidebarOpen(false)
  }

  async function handleDeleteChat(e, chatId) {
    e.stopPropagation()
    await deleteChat(chatId)
  }

  const isAnalyzePage = location.pathname === '/analyze' || location.pathname === '/'

  return (
    <>
      {/* Mobile overlay */}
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

        {/* Actions */}
        <button
          type="button"
          className={styles.newChatBtn}
          onClick={handleNewChat}
          disabled={creatingChat}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <line x1="8" y1="3" x2="8" y2="13"/><line x1="3" y1="8" x2="13" y2="8"/>
          </svg>
          {creatingChat ? 'Creating…' : 'New chat'}
        </button>

        <button
          type="button"
          className={`${styles.navBtn} ${isAnalyzePage ? styles.navBtnActive : ''}`}
          onClick={() => { navigate('/analyze'); setSidebarOpen(false) }}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="2" width="12" height="12" rx="2"/>
            <line x1="5" y1="5.5" x2="11" y2="5.5"/><line x1="5" y1="8" x2="11" y2="8"/><line x1="5" y1="10.5" x2="8.5" y2="10.5"/>
          </svg>
          Analyze a policy
        </button>

        {/* Divider */}
        <div className={styles.divider} />

        {/* Chat history */}
        <div className={styles.historyHeader}>
          <span>CONVERSATIONS</span>
          {loadingChats && <span className={styles.loadingDot} />}
        </div>

        <div className={styles.chatList}>
          {!loadingChats && chats.length === 0 && (
            <p className={styles.emptyMsg}>No conversations yet.<br/>Analyze a policy to begin.</p>
          )}
          {chats.map((chat) => {
            const isActive = !isAnalyzePage && String(activeChatId) === String(chat.id)
            return (
              <div
                key={chat.id}
                className={`${styles.chatItem} ${isActive ? styles.chatItemActive : ''}`}
              >
                <button
                  type="button"
                  className={styles.chatSelectBtn}
                  onClick={() => handleSelectChat(chat.id)}
                  title={chat.title || 'Untitled'}
                >
                  <svg className={styles.chatIcon} width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 10a1.5 1.5 0 01-1.5 1.5H4L2 14V3.5A1.5 1.5 0 013.5 2h9A1.5 1.5 0 0114 3.5V10z"/>
                  </svg>
                  <span className={styles.chatInfo}>
                    <span className={styles.chatTitle}>{chat.title || 'Untitled'}</span>
                    <span className={styles.chatDate}>{formatTime(chat.updated_at || chat.created_at)}</span>
                  </span>
                </button>
                <button
                  type="button"
                  className={styles.deleteBtn}
                  title="Delete conversation"
                  onClick={(e) => handleDeleteChat(e, chat.id)}
                >
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                    <line x1="2.5" y1="2.5" x2="9.5" y2="9.5"/><line x1="9.5" y1="2.5" x2="2.5" y2="9.5"/>
                  </svg>
                </button>
              </div>
            )
          })}
        </div>

        {/* Footer */}
        <div className={styles.footer}>
          <span className={styles.statusDot} />
          Local development
        </div>
      </aside>
    </>
  )
}
