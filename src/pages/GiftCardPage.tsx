import { useState } from 'react'
import { Link } from 'react-router-dom'
import styles from './GiftCardPage.module.css'

const amounts = [25, 50, 100, 150, 200]

export function GiftCardPage() {
  const [selected, setSelected] = useState(50)
  const [custom, setCustom] = useState('')
  const [isCustom, setIsCustom] = useState(false)
  const [recipientName, setRecipientName] = useState('')
  const [recipientEmail, setRecipientEmail] = useState('')
  const [senderName, setSenderName] = useState('')
  const [message, setMessage] = useState('')

  const amount = isCustom ? Number(custom) || 0 : selected

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    // TODO: Stripe checkout
    alert(`Gift card preview: €${amount} from ${senderName} to ${recipientName}`)
  }

  return (
    <div className={styles.page}>
      <nav className={styles.nav}>
        <Link to="/" className={styles.backLink}>&larr; back</Link>
      </nav>

      <div className={styles.container}>
        <header className={styles.header}>
          <h1 className={styles.title}>gift card</h1>
          <p className={styles.subtitle}>
            Give the gift of sound — a session, a lesson, or a creative experience.
          </p>
        </header>

        <form onSubmit={handleSubmit} className={styles.form}>
          {/* Amount selection */}
          <fieldset className={styles.fieldset}>
            <legend className={styles.legend}>amount</legend>
            <div className={styles.amountGrid}>
              {amounts.map((a) => (
                <button
                  key={a}
                  type="button"
                  className={`${styles.amountBtn} ${!isCustom && selected === a ? styles.amountActive : ''}`}
                  onClick={() => { setSelected(a); setIsCustom(false) }}
                >
                  €{a}
                </button>
              ))}
              <button
                type="button"
                className={`${styles.amountBtn} ${isCustom ? styles.amountActive : ''}`}
                onClick={() => setIsCustom(true)}
              >
                custom
              </button>
            </div>
            {isCustom && (
              <div className={styles.customWrap}>
                <span className={styles.currencySign}>€</span>
                <input
                  type="number"
                  min="5"
                  max="1000"
                  value={custom}
                  onChange={(e) => setCustom(e.target.value)}
                  className={styles.customInput}
                  placeholder="0"
                  autoFocus
                />
              </div>
            )}
          </fieldset>

          {/* Recipient */}
          <fieldset className={styles.fieldset}>
            <legend className={styles.legend}>recipient</legend>
            <input
              type="text"
              placeholder="their name"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              className={styles.input}
              required
            />
            <input
              type="email"
              placeholder="their email"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              className={styles.input}
              required
            />
          </fieldset>

          {/* Sender */}
          <fieldset className={styles.fieldset}>
            <legend className={styles.legend}>from</legend>
            <input
              type="text"
              placeholder="your name"
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              className={styles.input}
              required
            />
          </fieldset>

          {/* Message */}
          <fieldset className={styles.fieldset}>
            <legend className={styles.legend}>personal message</legend>
            <textarea
              placeholder="optional — a few words for the recipient"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className={styles.textarea}
              rows={3}
            />
          </fieldset>

          {/* Preview card */}
          <div className={styles.preview}>
            <div className={styles.previewCard}>
              <span className={styles.previewLabel}>Leon Somov</span>
              <span className={styles.previewAmount}>€{amount}</span>
              {recipientName && (
                <span className={styles.previewTo}>for {recipientName}</span>
              )}
              {message && (
                <p className={styles.previewMsg}>"{message}"</p>
              )}
              {senderName && (
                <span className={styles.previewFrom}>— {senderName}</span>
              )}
            </div>
          </div>

          <button
            type="submit"
            className={styles.submitBtn}
            disabled={amount < 5}
          >
            purchase gift card — €{amount}
          </button>
        </form>
      </div>
    </div>
  )
}
