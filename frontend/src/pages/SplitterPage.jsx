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
  const { analyzePolicy, analyzeUrl, activeChatId } = useChatContext()

  const [inputMode, setInputMode] = useState('text') // 'text' | 'url'
  const [text, setText] = useState('')
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const textareaRef = useRef(null)

  useEffect(() => {
    if (inputMode === 'text') {
      textareaRef.current?.focus()
    }
  }, [inputMode])

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (inputMode === 'text') {
      if (!text.trim() || loading) return
      setLoading(true)
      try {
        const sessionId = await analyzePolicy(text.trim(), activeChatId)
        navigate(`/chat/${sessionId}`)
      } catch (err) {
        setError(err.message || 'Could not analyze the policy text.')
      } finally {
        setLoading(false)
      }
    } else {
      if (!url.trim() || loading) return
      setLoading(true)
      try {
        const sessionId = await analyzeUrl(url.trim(), activeChatId)
        navigate(`/chat/${sessionId}`)
      } catch (err) {
        setError(err.message || 'Could not fetch or analyze the policy URL.')
      } finally {
        setLoading(false)
      }
    }
  }

  function loadSample() {
    setText(SAMPLE_POLICY)
    setError('')
  }

  function clearAll() {
    setText('')
    setUrl('')
    setError('')
    if (inputMode === 'text') textareaRef.current?.focus()
  }

  return (
    <div className={styles.page}>
      {/* Header */}
      <header className={styles.header}>
        <div>
          <div className={styles.eyebrow}>DOCUMENT ANALYSIS</div>
          <h1>Understand the fine print.</h1>
          <p>Paste a Terms of Service or Privacy Policy text or URL. ClauseLens will analyze it and open a conversation so you can ask follow-up questions.</p>
        </div>
      </header>

      {/* Workspace */}
      <div className={styles.workspace}>
        {/* Input panel */}
        <form className={styles.panel} onSubmit={handleSubmit}>
          <div className={styles.panelHeader}>
            <div>
              <h2>Policy Input</h2>
              <p>Choose text paste or enter a live URL.</p>
            </div>
            {/* Input tabs */}
            <div className={styles.tabs}>
              <button
                type="button"
                className={`${styles.tab} ${inputMode === 'text' ? styles.tabActive : ''}`}
                onClick={() => setInputMode('text')}
              >
                Paste Text
              </button>
              <button
                type="button"
                className={`${styles.tab} ${inputMode === 'url' ? styles.tabActive : ''}`}
                onClick={() => setInputMode('url')}
              >
                Website URL
              </button>
            </div>
          </div>

          {inputMode === 'text' ? (
            <>
              <textarea
                ref={textareaRef}
                className={styles.textarea}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={'Paste Terms of Service or Privacy Policy text here…\n\nTips: Copy full sections including data practices, cancellations, and arbitration clauses.'}
                maxLength={80000}
                aria-label="Policy text"
              />

              <div className={styles.meta}>
                <span>{text.length.toLocaleString()} / 80,000 characters</span>
                <button type="button" className={styles.linkBtn} onClick={loadSample}>
                  Load sample policy
                </button>
              </div>
            </>
          ) : (
            <div className={styles.urlInputGroup}>
              <label className={styles.urlLabel} htmlFor="policyUrl">
                Policy Web Address:
              </label>
              <div className={styles.urlFieldWrap}>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                  <circle cx="8" cy="8" r="6" />
                  <line x1="2" y1="8" x2="14" y2="8" />
                  <path d="M8 2a10 10 0 010 12" />
                  <path d="M8 2a10 10 0 000 12" />
                </svg>
                <input
                  id="policyUrl"
                  type="url"
                  className={styles.urlInput}
                  placeholder="https://example.com/terms-of-service"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  required
                />
              </div>
              <p className={styles.urlHint}>
                ClauseLens will fetch the public web page, strip formatting and tags, and analyze its core text.
              </p>
            </div>
          )}

          {error && (
            <div className={styles.error} role="alert">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <circle cx="8" cy="8" r="6.5"/><line x1="8" y1="5" x2="8" y2="8.5"/><circle cx="8" cy="11" r="0.5" fill="currentColor"/>
              </svg>
              {error}
            </div>
          )}

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={clearAll}
              disabled={(!text && !url) || loading}
            >
              Clear
            </button>
            <button
              type="submit"
              className={styles.primaryBtn}
              disabled={inputMode === 'text' ? (!text.trim() || loading) : (!url.trim() || loading)}
            >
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
                <h3>Paste text or enter URL</h3>
                <p>Supply terms from any web service, software license, or privacy agreement.</p>
              </div>
            </div>
            <div className={styles.step}>
              <div className={styles.stepNum}>2</div>
              <div>
                <h3>AI analysis & Risk Assessment</h3>
                <p>ClauseLens evaluates overall risk (Low, Moderate, High), identifies red flags, and extracts data practices.</p>
              </div>
            </div>
            <div className={styles.step}>
              <div className={styles.stepNum}>3</div>
              <div>
                <h3>Chat & Interactive Q&A</h3>
                <p>Follow-up with questions streamed live in real-time. Export reports to Markdown, text, or print.</p>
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
