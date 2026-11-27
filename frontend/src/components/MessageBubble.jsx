import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import styles from './MessageBubble.module.css'

export default function MessageBubble({ message }) {
  const isUser = message.role === 'user'

  return (
    <article className={`${styles.message} ${isUser ? styles.userMessage : styles.assistantMessage}`}>
      <div className={styles.avatar}>
        {isUser ? 'You' : 'CL'}
      </div>
      <div className={styles.body}>
        <div className={styles.role}>
          {isUser ? 'You' : 'ClauseLens'}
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
            Answered in {(message.latency_ms / 1000).toFixed(1)}s
          </span>
        )}
      </div>
    </article>
  )
}
