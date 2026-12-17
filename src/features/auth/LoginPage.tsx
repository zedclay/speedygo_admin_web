import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { adminApi, authApi } from '../../lib/api/adminApi'
import { ApiError } from '../../lib/api/types'
import {
  dzLocalNineToE164,
  isValidDzLocalNine,
  sanitizeDzLocalInput,
} from '../../lib/auth/dzPhone'
import { useSessionStore } from '../../lib/auth/sessionStore'
import { useI18n } from '../../lib/i18n/I18nProvider'
import { Button } from '../../components/ui/Button'

type LoginChannel = 'PHONE' | 'EMAIL'

/**
 * Hosted Admin OTP transport is SMS (SMSSAK) only today.
 * Keep EMAIL selectable in the UI once delivery is verified on the host.
 */
const EMAIL_OTP_ENABLED = false

function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase()
}

function isValidEmail(raw: string): boolean {
  const email = normalizeEmail(raw)
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 255
}

export function LoginPage() {
  const { t, locale, setLocale } = useI18n()
  const navigate = useNavigate()
  const tokens = useSessionStore((s) => s.tokens)
  const setTokens = useSessionStore((s) => s.setTokens)
  const setMe = useSessionStore((s) => s.setMe)
  const clearSession = useSessionStore((s) => s.clearSession)

  const [channel, setChannel] = useState<LoginChannel>('PHONE')
  const [phoneLocal, setPhoneLocal] = useState('')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [deviceId] = useState(() => crypto.randomUUID())

  if (tokens) return <Navigate to="/" replace />

  const identifierReady =
    channel === 'PHONE'
      ? isValidDzLocalNine(phoneLocal)
      : EMAIL_OTP_ENABLED && isValidEmail(email)

  function resolvedIdentifier(): string {
    if (channel === 'PHONE') return dzLocalNineToE164(phoneLocal)
    return normalizeEmail(email)
  }

  async function requestOtp() {
    setError(null)
    setBusy(true)
    try {
      await authApi.requestOtp({
        channel,
        identifier: resolvedIdentifier(),
      })
      setOtpSent(true)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('error'))
    } finally {
      setBusy(false)
    }
  }

  async function onRequestOtp(e: FormEvent) {
    e.preventDefault()
    if (!identifierReady) return
    await requestOtp()
  }

  async function onResend() {
    if (!identifierReady || busy) return
    setCode('')
    await requestOtp()
  }

  async function onVerify(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const id = resolvedIdentifier()
      const nextTokens = await authApi.verifyOtp({
        channel,
        identifier: id,
        code: code.trim(),
        deviceId,
      })
      setTokens(nextTokens)
      try {
        const me = await adminApi.me()
        setMe(me)
        if (me.preferredLocale === 'ar' || me.preferredLocale === 'fr') {
          // Locale applied on next shell load via ProtectedRoute sync.
          localStorage.setItem('speedygo.admin.locale', me.preferredLocale)
        }
        navigate('/', { replace: true })
      } catch (err) {
        clearSession()
        const message =
          err instanceof ApiError && err.status === 403
            ? t('forbidden')
            : err instanceof ApiError
              ? err.message
              : t('forbidden')
        setError(message)
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('error'))
    } finally {
      setBusy(false)
    }
  }

  function selectChannel(next: LoginChannel) {
    if (next === 'EMAIL' && !EMAIL_OTP_ENABLED) return
    setChannel(next)
    setError(null)
    setOtpSent(false)
    setCode('')
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-locale-row">
          <span className="muted">{t('language')}</span>
          <div className="login-locale-toggle" role="group" aria-label={t('language')}>
            <button
              type="button"
              className={locale === 'fr' ? 'is-active' : undefined}
              onClick={() => setLocale('fr')}
            >
              FR
            </button>
            <button
              type="button"
              className={locale === 'ar' ? 'is-active' : undefined}
              onClick={() => setLocale('ar')}
            >
              AR
            </button>
          </div>
        </div>

        <h1>{t('loginTitle')}</h1>
        <p className="muted">{t('loginSubtitle')}</p>
        {error ? <div className="banner banner-error">{error}</div> : null}

        {!otpSent ? (
          <form className="stack" onSubmit={onRequestOtp}>
            <div
              className="login-channel-chooser"
              role="tablist"
              aria-label={t('loginChannelChooser')}
            >
              <button
                type="button"
                role="tab"
                aria-selected={channel === 'PHONE'}
                className={channel === 'PHONE' ? 'is-active' : undefined}
                onClick={() => selectChannel('PHONE')}
              >
                {t('loginChannelPhone')}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={channel === 'EMAIL'}
                className={channel === 'EMAIL' ? 'is-active' : undefined}
                disabled={!EMAIL_OTP_ENABLED}
                title={
                  EMAIL_OTP_ENABLED ? undefined : t('loginEmailUnavailableHint')
                }
                onClick={() => selectChannel('EMAIL')}
              >
                {t('loginChannelEmail')}
              </button>
            </div>

            {!EMAIL_OTP_ENABLED ? (
              <p className="muted login-email-gate">{t('loginEmailUnavailableHint')}</p>
            ) : null}

            {channel === 'PHONE' ? (
              <div className="field">
                <label htmlFor="phone-local">{t('loginChannelPhone')}</label>
                <div className="login-phone-row">
                  <span className="login-phone-prefix" aria-hidden="true">
                    <span className="login-phone-flag">🇩🇿</span>
                    <span>+213</span>
                  </span>
                  <input
                    id="phone-local"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    placeholder={t('loginPhonePlaceholder')}
                    value={phoneLocal}
                    onChange={(e) =>
                      setPhoneLocal(sanitizeDzLocalInput(e.target.value))
                    }
                    onPaste={(e) => {
                      const text = e.clipboardData.getData('text')
                      if (!text) return
                      e.preventDefault()
                      setPhoneLocal(sanitizeDzLocalInput(text))
                    }}
                    maxLength={9}
                    required
                    aria-describedby="phone-prefix-desc"
                  />
                </div>
                <span id="phone-prefix-desc" className="sr-only">
                  {t('loginPhonePrefixHint')}
                </span>
              </div>
            ) : (
              <div className="field">
                <label htmlFor="email">{t('loginChannelEmail')}</label>
                <input
                  id="email"
                  type="email"
                  autoComplete="username"
                  placeholder={t('loginEmailPlaceholder')}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={!EMAIL_OTP_ENABLED}
                />
              </div>
            )}

            <Button type="submit" disabled={busy || !identifierReady}>
              {t('sendOtp')}
            </Button>
          </form>
        ) : (
          <form className="stack" onSubmit={onVerify}>
            <p className="muted">
              {channel === 'PHONE'
                ? t('loginOtpSentPhone')
                : t('loginOtpSentEmail')}
            </p>
            <div className="field">
              <label htmlFor="otp">{t('otpCode')}</label>
              <input
                id="otp"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(e) =>
                  setCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                }
                required
                minLength={6}
                maxLength={6}
              />
            </div>
            <div className="row">
              <Button type="submit" disabled={busy || code.length !== 6}>
                {t('verify')}
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={busy}
                onClick={() => void onResend()}
              >
                {t('loginResendOtp')}
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  setOtpSent(false)
                  setCode('')
                  setError(null)
                }}
              >
                {t('back')}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
