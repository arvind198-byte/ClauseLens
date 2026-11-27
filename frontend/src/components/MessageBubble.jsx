import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import FeedbackModal from './FeedbackModal.jsx'
import styles from './MessageBubble.module.css'

export default function MessageBubble({ message, sessionId }) {
  const isUser = message.role === 'user'
  const [copied, setCopied] = useState(false)
  const [showFeedback, setShowFeedback] = useState(false)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(message.content)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (e) {
      console.error('Failed to copy', e)
    }
  }

  return (
    <>
      <article className={`${styles.message} ${isUser ? styles.userMessage : styles.assistantMessage}`}>
        <div className={styles.avatar}>
          {isUser ? 'You' : 'CL'}
        </div>
        <div className={styles.body}>
          <div className={styles.topRow}>
            <div className={styles.role}>
              {isUser ? 'You' : 'ClauseLens'}
            </div>
            {!isUser && message.content && (
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.actionBtn}
                  onClick={handleCopy}
                  title="Copy markdown text"
                >
                  {copied ? (
                    <span className={styles.copiedText}>✓ Copied</span>
                  ) : (
                    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                      <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
                      <path d="M10.5 5.5V3.5a1.5 1.5 0 00-1.5-1.5h-5A1.5 1.5 0 002.5 3.5v5a1.5 1.5 0 001.5 1.5h2" />
                    </svg>
                  )}
                </button>
                <button
                  type="button"
                  className={styles.actionBtn}
                  onClick={() => setShowFeedback(true)}
                  title="Rate this response"
                >
                  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                    <path d="M9.5 2.5a1.5 1.5 0 013 0v4h2a1.5 1.5 0 011.5 1.5v4a3 3 0 01-3 3h-6a3 3 0 01-3-3v-7a3 3 0 013-3h2.5z" />
                    <line x1="2" y1="8" x2="2" y2="15" />
                  </svg>
                </button>
              </div>
            )}
          </div>

          <div className={styles.content}>
            {isUser ? (
              <p>{message.content}</p>
            ) : (
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {message.content}
              </ReactMarkdown>
            )}
          </div>

          {message.latency_ms != null && (
            <span className={styles.meta}>
              Answered in {(message.latency_ms / 1000).toFixed(1)}s {message.model && `· ${message.model}`}
            </span>
          )}
        </div>
      </article>

      {showFeedback && (
        <FeedbackModal
          sessionId={sessionId || message.session_id}
          onClose={() => setShowFeedback(false)}
        />
      )}
    </>
  )
}
