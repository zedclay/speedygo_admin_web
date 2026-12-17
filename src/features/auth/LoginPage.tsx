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
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [deviceId] = useState(() => crypto.randomUUID())

  if (tokens) return <Navigate to="/" replace />

  const phoneReady = isValidDzLocalNine(phoneLocal)
  const emailReady = isValidEmail(email) && password.length >= 8

  async function afterTokens(nextTokens: Awaited<ReturnType<typeof authApi.verifyOtp>>) {
    setTokens(nextTokens)
    try {
      const me = await adminApi.me()
      setMe(me)
      if (me.preferredLocale === 'ar' || me.preferredLocale === 'fr') {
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
  }

  async function requestOtp() {
    setError(null)
    setBusy(true)
    try {
      await authApi.requestOtp({
        channel: 'PHONE',
        identifier: dzLocalNineToE164(phoneLocal),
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
    if (!phoneReady) return
    await requestOtp()
  }

  async function onResend() {
    if (!phoneReady || busy) return
    setCode('')
    await requestOtp()
  }

  async function onVerifyPhone(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const nextTokens = await authApi.verifyOtp({
        channel: 'PHONE',
        identifier: dzLocalNineToE164(phoneLocal),
        code: code.trim(),
        deviceId,
      })
      await afterTokens(nextTokens)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('error'))
    } finally {
      setBusy(false)
    }
  }

  async function onEmailPasswordLogin(e: FormEvent) {
    e.preventDefault()
    if (!emailReady) return
    setError(null)
    setBusy(true)
    try {
      const nextTokens = await authApi.loginAdminPassword({
        email: normalizeEmail(email),
        password,
        deviceId,
      })
      setPassword('')
      await afterTokens(nextTokens)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('error'))
    } finally {
      setBusy(false)
    }
  }

  function selectChannel(next: LoginChannel) {
    setChannel(next)
    setError(null)
    setOtpSent(false)
    setCode('')
    setPassword('')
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
            onClick={() => selectChannel('EMAIL')}
          >
            {t('loginChannelEmail')}
          </button>
        </div>

        {channel === 'PHONE' ? (
          !otpSent ? (
            <form className="stack" onSubmit={onRequestOtp}>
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

              <Button type="submit" disabled={busy || !phoneReady}>
                {t('sendOtp')}
              </Button>
            </form>
          ) : (
            <form className="stack" onSubmit={onVerifyPhone}>
              <p className="muted">{t('loginOtpSentPhone')}</p>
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
          )
        ) : (
          <form className="stack" onSubmit={onEmailPasswordLogin}>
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
              />
            </div>
            <div className="field">
              <label htmlFor="password">{t('loginPassword')}</label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder={t('loginPasswordPlaceholder')}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
              />
            </div>
            <Button type="submit" disabled={busy || !emailReady}>
              {t('verify')}
            </Button>
          </form>
        )}
      </div>
    </div>
  )
}
