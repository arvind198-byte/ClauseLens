import { useState, useMemo } from 'react'
import { useChatContext } from '../context/ChatContext.jsx'
import { api } from '../api.js'
import styles from './ComparePage.module.css'

export default function ComparePage() {
  const { chats } = useChatContext()
  const [leftChatId, setLeftChatId] = useState('')
  const [rightChatId, setRightChatId] = useState('')
  const [leftMessages, setLeftMessages] = useState([])
  const [rightMessages, setRightMessages] = useState([])
  const [loadingLeft, setLoadingLeft] = useState(false)
  const [loadingRight, setLoadingRight] = useState(false)

  const eligibleChats = useMemo(() => chats.filter((c) => c.has_policy), [chats])

  async function handleSelectLeft(id) {
    setLeftChatId(id)
    if (!id) {
      setLeftMessages([])
      return
    }
    setLoadingLeft(true)
    try {
      const msgs = await api.getMessages(id)
      setLeftMessages(msgs)
    } finally {
      setLoadingLeft(false)
    }
  }

  async function handleSelectRight(id) {
    setRightChatId(id)
    if (!id) {
      setRightMessages([])
      return
    }
    setLoadingRight(true)
    try {
      const msgs = await api.getMessages(id)
      setRightMessages(msgs)
    } finally {
      setLoadingRight(false)
    }
  }

  const leftAnalysis = leftMessages.find((m) => m.role === 'assistant')?.content || ''
  const rightAnalysis = rightMessages.find((m) => m.role === 'assistant')?.content || ''

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.eyebrow}>POLICY COMPARISON</div>
        <h1>Compare Policy Analyses</h1>
        <p>Select two analyzed policies to review differences in risks, clauses, and commitments side-by-side.</p>
      </header>

      <div className={styles.compareGrid}>
        {/* Left Column */}
        <div className={styles.column}>
          <div className={styles.selectorWrap}>
            <label className={styles.label}>Policy A:</label>
            <select
              className={styles.select}
              value={leftChatId}
              onChange={(e) => handleSelectLeft(e.target.value)}
            >
              <option value="">Select a policy conversation...</option>
              {eligibleChats.map((c) => (
                <option key={c.id} value={c.id} disabled={String(c.id) === String(rightChatId)}>
                  {c.title} {c.risk_level ? `(${c.risk_level.toUpperCase()})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.contentCard}>
            {loadingLeft ? (
              <div className={styles.empty}>Loading analysis...</div>
            ) : leftAnalysis ? (
              <pre className={styles.preContent}>{leftAnalysis}</pre>
            ) : (
              <div className={styles.empty}>
                Choose a policy above to display its AI analysis here.
              </div>
            )}
          </div>
        </div>

        {/* Right Column */}
        <div className={styles.column}>
          <div className={styles.selectorWrap}>
            <label className={styles.label}>Policy B:</label>
            <select
              className={styles.select}
              value={rightChatId}
              onChange={(e) => handleSelectRight(e.target.value)}
            >
              <option value="">Select a policy conversation...</option>
              {eligibleChats.map((c) => (
                <option key={c.id} value={c.id} disabled={String(c.id) === String(leftChatId)}>
                  {c.title} {c.risk_level ? `(${c.risk_level.toUpperCase()})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.contentCard}>
            {loadingRight ? (
              <div className={styles.empty}>Loading analysis...</div>
            ) : rightAnalysis ? (
              <pre className={styles.preContent}>{rightAnalysis}</pre>
            ) : (
              <div className={styles.empty}>
                Choose a policy above to display its AI analysis here.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
