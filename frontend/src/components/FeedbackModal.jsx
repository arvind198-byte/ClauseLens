import { useState } from 'react'
import { api } from '../api.js'
import styles from './FeedbackModal.module.css'

export default function FeedbackModal({ sessionId, onClose }) {
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    if (!sessionId) return
    setSubmitting(true)
    setError('')
    try {
      await api.submitFeedback(sessionId, rating, comment.trim() || null)
      setSubmitted(true)
      setTimeout(onClose, 1500)
    } catch (err) {
      setError(err.message || 'Could not save feedback.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <h3>Share Feedback</h3>
          <button type="button" className={styles.closeBtn} onClick={onClose}>×</button>
        </div>

        {submitted ? (
          <div className={styles.successMessage}>
            <span className={styles.checkIcon}>✓</span>
            <p>Thank you! Your feedback helps improve ClauseLens.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className={styles.form}>
            <p className={styles.desc}>How accurate and helpful was this policy analysis?</p>

            <div className={styles.starRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  type="button"
                  key={star}
                  className={`${styles.starBtn} ${rating >= star ? styles.starActive : ''}`}
                  onClick={() => setRating(star)}
                  aria-label={`${star} star`}
                >
                  ★
                </button>
              ))}
            </div>

            <textarea
              className={styles.textarea}
              placeholder="Any details or suggestions (optional)..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
            />

            {error && <div className={styles.error}>{error}</div>}

            <div className={styles.actions}>
              <button type="button" className={styles.cancelBtn} onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className={styles.submitBtn} disabled={submitting}>
                {submitting ? 'Submitting...' : 'Send Feedback'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
