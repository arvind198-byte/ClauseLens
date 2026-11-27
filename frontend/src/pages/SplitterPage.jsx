import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useChatContext } from '../context/ChatContext.jsx'
import styles from './SplitterPage.module.css'

const SAMPLE_POLICY = `1. Automatic Renewal
Your subscription automatically renews at the end of each billing period unless you cancel at least 24 hours before renewal.

2. Information Sharing
We may share personal information with our service providers and advertising partners to operate, improve, and promote our services.

3. Changes to These Terms
We may update these Terms from time to time. Continued use of the service after changes are posted means you accept the updated Terms.`

export default function SplitterPage() {
  const navigate = useNavigate()
  const { analyzePolicy, activeChatId } = useChatContext()

  const [text, setText] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const textareaRef = useRef(null)

  useEffect(() => {
    textareaRef.current?.focus()
  }, [])

  async function handleSubmit(e) {
    e.preventDefault()
    if (!text.trim() || loading) return
    setLoading(true)
    setError('')
    try {
      const sessionId = await analyzePolicy(text.trim(), activeChatId)
      navigate(`/chat/${sessionId}`)
    } catch (err) {
      setError(err.message || 'Could not analyze the policy text.')
    } finally {
      setLoading(false)
    }
  }

  function loadSample() {
    setText(SAMPLE_POLICY)
    setError('')
  }

  function clearAll() {
    setText('')
    setError('')
    textareaRef.current?.focus()
  }

  return (
    <div className={styles.page}>
      {/* Header */}
      <header className={styles.header}>
        <div>
          <div className={styles.eyebrow}>DOCUMENT ANALYSIS</div>
          <h1>Understand the fine print.</h1>
          <p>Paste a Terms of Service or Privacy Policy. ClauseLens will analyze it and open a conversation so you can ask follow-up questions.</p>
        </div>
      </header>

      {/* Workspace */}
      <div className={styles.workspace}>
        {/* Input panel */}
        <form className={styles.panel} onSubmit={handleSubmit}>
          <div className={styles.panelHeader}>
            <div>
              <h2>Policy text</h2>
              <p>Paste the document you want analyzed.</p>
            </div>
            <span className={styles.badge}>TEXT INPUT</span>
          </div>

          <textarea
            ref={textareaRef}
            className={styles.textarea}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={'Paste Terms of Service or Privacy Policy text here…\n\nPDF and URL input are not available yet.'}
            maxLength={80000}
            aria-label="Policy text"
          />

          <div className={styles.meta}>
            <span>{text.length.toLocaleString()} / 80,000 characters</span>
            <button type="button" className={styles.linkBtn} onClick={loadSample}>
              Load sample policy
            </button>
          </div>

          {error && (
            <div className={styles.error} role="alert">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <circle cx="8" cy="8" r="6.5"/><line x1="8" y1="5" x2="8" y2="8.5"/><circle cx="8" cy="11" r="0.5" fill="currentColor"/>
              </svg>
              {error}
            </div>
          )}

          <div className={styles.actions}>
            <button type="button" className={styles.secondaryBtn} onClick={clearAll} disabled={!text}>
              Clear
            </button>
            <button type="submit" className={styles.primaryBtn} disabled={!text.trim() || loading}>
              {loading ? (
                <>
                  <span className={styles.spinner} />
                  Analyzing…
                </>
              ) : (
                <>
                  Analyze policy
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="3" y1="8" x2="13" y2="8"/><polyline points="9,4 13,8 9,12"/>
                  </svg>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Info panel */}
        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <h2>How it works</h2>
              <p>What happens when you submit a policy.</p>
            </div>
            <span className={styles.badge}>GEMINI AI</span>
          </div>

          <div className={styles.steps}>
            <div className={styles.step}>
              <div className={styles.stepNum}>1</div>
              <div>
                <h3>Paste your policy</h3>
                <p>Copy and paste the full text of a Terms of Service, Privacy Policy, or EULA.</p>
              </div>
            </div>
            <div className={styles.step}>
              <div className={styles.stepNum}>2</div>
              <div>
                <h3>AI analysis</h3>
                <p>ClauseLens uses Gemini to produce a structured report: key terms, risk flags, data practices, and a plain-language summary.</p>
              </div>
            </div>
            <div className={styles.step}>
              <div className={styles.stepNum}>3</div>
              <div>
                <h3>Ask follow-up questions</h3>
                <p>The analysis opens in a chat conversation. Ask anything about the policy and get specific, evidence-grounded answers.</p>
              </div>
            </div>
          </div>

          <div className={styles.disclaimer}>
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <circle cx="8" cy="8" r="6.5"/><line x1="8" y1="7" x2="8" y2="11"/><circle cx="8" cy="5" r="0.5" fill="currentColor"/>
            </svg>
            ClauseLens provides informational summaries, not legal advice. Always verify important decisions against the original policy.
          </div>
        </section>
      </div>
    </div>
  )
}
