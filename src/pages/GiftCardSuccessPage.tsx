import { Link } from 'react-router-dom'
import styles from './GiftCardSuccessPage.module.css'

export function GiftCardSuccessPage() {
  // TODO: read from URL params or Stripe session
  const code = 'LS-GIFT-XXXX'
  const amount = 50

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <div className={styles.checkmark}>&#10003;</div>
        <h1 className={styles.title}>gift card sent</h1>
        <p className={styles.subtitle}>
          The recipient will receive an email with their gift card code shortly.
        </p>

        <div className={styles.codeCard}>
          <span className={styles.codeLabel}>gift card code</span>
          <span className={styles.code}>{code}</span>
          <span className={styles.codeAmount}>€{amount}</span>
        </div>

        <Link to="/" className={styles.homeLink}>
          &larr; back to leonsomov.com
        </Link>
      </div>
    </div>
  )
}
