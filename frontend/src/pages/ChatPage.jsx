import { useState, useRef, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useChatContext } from '../context/ChatContext.jsx'
import MessageBubble from '../components/MessageBubble.jsx'
import ExportMenu from '../components/ExportMenu.jsx'
import styles from './ChatPage.module.css'

export default function ChatPage() {
  const { chatId } = useParams()
  const navigate = useNavigate()
  const {
    activeChat, activeChatId, messages, loadingMessages,
    sending, chatError, setChatError,
    openChat, sendMessage,
  } = useChatContext()

  const [input, setInput] = useState('')
  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)

  /* Sync route param → context */
  useEffect(() => {
    if (chatId && String(chatId) !== String(activeChatId)) {
      openChat(chatId)
    }
  }, [chatId, activeChatId, openChat])

  /* Scroll to bottom on new messages */
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, sending])

  /* Focus input when chat loads */
  useEffect(() => {
    if (!loadingMessages && activeChat?.has_policy) {
      inputRef.current?.focus()
    }
  }, [loadingMessages, activeChat])

  async function handleSubmit(e) {
    e.preventDefault()
    const content = input.trim()
    if (!content) return
    setInput('')
    await sendMessage(content)
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      e.currentTarget.form?.requestSubmit()
    }
  }

  const hasPolicy = activeChat?.has_policy

  return (
    <div className={styles.page}>
      {/* Header */}
      <header className={styles.header}>
        <div className={styles.headerTitleWrap}>
          <div className={styles.eyebrow}>
            CLAUSELENS / CONVERSATION
            {activeChat?.risk_level && (
              <span className={`${styles.riskBadge} ${styles[activeChat.risk_level] || ''}`}>
                {activeChat.risk_level.toUpperCase()} RISK
              </span>
            )}
          </div>
          <h1>{activeChat?.title || 'Policy conversation'}</h1>
        </div>

        <div className={styles.headerActions}>
          {messages.length > 0 && (
            <ExportMenu title={activeChat?.title} messages={messages} />
          )}

          <button
            type="button"
            className={styles.analyzeBtn}
            onClick={() => navigate('/analyze')}
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2" y="2" width="12" height="12" rx="2" />
              <line x1="5" y1="5.5" x2="11" y2="5.5" /><line x1="5" y1="8" x2="11" y2="8" /><line x1="5" y1="10.5" x2="8.5" y2="10.5" />
            </svg>
            Analyze another
          </button>
        </div>
      </header>

      {/* Error */}
      {chatError && (
        <div className={styles.error} role="alert">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <circle cx="8" cy="8" r="6.5" /><line x1="8" y1="5" x2="8" y2="8.5" /><circle cx="8" cy="11" r="0.5" fill="currentColor" />
          </svg>
          <span>{chatError}</span>
          <button
            type="button"
            className={styles.errorClose}
            onClick={() => setChatError('')}
            aria-label="Dismiss"
          >×</button>
        </div>
      )}

      {/* Messages area */}
      <section className={styles.messageArea}>
        {loadingMessages ? (
          <div className={styles.empty}>
            <div className={styles.spinner} />
            <p>Loading conversation…</p>
          </div>
        ) : messages.length === 0 ? (
          <div className={styles.empty}>
            <div className={styles.emptyIcon}>CL</div>
            <h2>{hasPolicy ? 'Ask about this policy' : 'No policy attached'}</h2>
            <p>
              {hasPolicy
                ? 'Your analysis is ready. Ask a question about the policy below.'
                : 'Go to Analyze a policy, paste a document or URL, and submit it. Then come back here to ask follow-up questions.'}
            </p>
            {hasPolicy && (
              <div className={styles.suggestions}>
                <button type="button" onClick={() => setInput('What should I look for in this privacy policy?')}>
                  What should I look for in this privacy policy?
                </button>
                <button type="button" onClick={() => setInput('Explain the most important risks in plain language.')}>
                  Explain the most important risks
                </button>
                <button type="button" onClick={() => setInput('What data is being collected and shared?')}>
                  What data is collected and shared?
                </button>
                <button type="button" onClick={() => setInput('How can I cancel or delete my account?')}>
                  How can I cancel or delete my account?
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className={styles.messageList}>
            {messages.map((msg, i) => (
              <MessageBubble
                key={msg.id ?? `${msg.role}-${i}`}
                message={msg}
                sessionId={chatId}
              />
            ))}
            {sending && (
              <div className={styles.typing}>
                <span /><span /><span />
                <span className={styles.typingText}>ClauseLens is thinking…</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </section>

      {/* Composer */}
      <form className={styles.composer} onSubmit={handleSubmit}>
        <textarea
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={hasPolicy ? 'Ask a follow-up question…' : 'Analyze a policy first…'}
          aria-label="Message ClauseLens"
          rows={2}
          maxLength={4000}
          disabled={sending || loadingMessages || !hasPolicy}
        />
        <div className={styles.composerFooter}>
          <span className={styles.hint}>Enter to send · Shift+Enter for a new line</span>
          <button
            type="submit"
            className={styles.sendBtn}
            disabled={!input.trim() || sending || loadingMessages || !hasPolicy}
          >
            {sending ? (
              <><span className={styles.spinnerSmall} /> Streaming…</>
            ) : (
              <>
                Send
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="8" y1="13" x2="8" y2="3" /><polyline points="4,7 8,3 12,7" />
                </svg>
              </>
            )}
          </button>
        </div>
      </form>

      <p className={styles.chatDisclaimer}>
        ClauseLens provides informational assistance, not legal advice. Verify important decisions against the original policy.
      </p>
    </div>
  )
}
