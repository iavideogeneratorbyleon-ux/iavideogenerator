import { getAuthError } from '../../i18n';
import React, { useEffect, useRef, useState } from 'react';
import { useGoogleLogin } from '@react-oauth/google';
import { useAuth, type AuthUser } from '../../context/AuthContext';
import { useTranslation } from '../../hooks/useTranslations';
import { type PlanTier } from '../wizard/wizardStorage';
import styles from './AuthModal.module.css';

class AuthRequestError extends Error {}

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode?: 'login' | 'signup';
  selectedPlan?: PlanTier;
  onLoginSuccess?: () => void;
}

const API_BASE_URL =
  import.meta.env?.VITE_API_URL || 'http://localhost:3030';

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  mode = 'signup',
  selectedPlan,
  onLoginSuccess,
}) => {
  const {  language, t } = useTranslation();

  const [isRegistering, setIsRegistering] = useState(mode === 'signup');
  const [step, setStep] = useState<'credentials' | 'verify'>('credentials');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [name, setName] = useState('');
  const [otp, setOtp] = useState<string[]>(['', '', '', '', '', '']);
  const [resendCooldown, setResendCooldown] = useState(0);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [verifyStatus, setVerifyStatus] = useState<
    'idle' | 'verifying' | 'success' | 'error'
  >('idle');

  const { completeAuth, selectedPlanForAuth } = useAuth();
  const targetPlan = selectedPlan ?? selectedPlanForAuth ?? 'free_trial';

  useEffect(() => {
    if (isOpen) {
      setIsRegistering(mode === 'signup');
      setStep('credentials');
      setError('');
      setVerifyStatus('idle');
      setOtp(['', '', '', '', '', '']);
    }
  }, [isOpen, mode]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const syncCreditsAndFinish = (
    userObj: Record<string, unknown>,
    resolvedPlan: PlanTier
  ) => {
    if (typeof userObj.credits === 'number') {
      window.dispatchEvent(
        new CustomEvent('cempa:credits-updated', {
          detail: { credits: userObj.credits },
        })
      );
    }

    const userProfile: AuthUser = {
      id: String(
        userObj.id || userObj._id || userObj.email || 'cempa-user'
      ),
      name:
        String(userObj.name || '').trim() ||
        (typeof userObj.email === 'string'
          ? userObj.email.split('@')[0]
          : t.uiText.authModal.user),
      email: String(userObj.email || email),
      plan: resolvedPlan,
      credits: typeof userObj.credits === 'number' ? userObj.credits : undefined,
      avatarUrl:
        typeof userObj.avatarUrl === 'string'
          ? userObj.avatarUrl
          : typeof userObj.picture === 'string'
          ? userObj.picture
          : undefined,
      provider:
        userObj.provider === 'google' ? 'google' : 'email',
    };

    completeAuth(userProfile, resolvedPlan);
    onLoginSuccess?.();
    onClose();
  };

  const handleGoogleLogin = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(`${API_BASE_URL}/api/auth/google`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            token: tokenResponse.access_token,
            plan: targetPlan,
          }),
        });

        const data = await res.json();

        if (res.ok) {
          const userObj = (data.user || data) as Record<string, unknown>;
          const resolvedPlan =
            (typeof userObj.plan === 'string'
              ? (userObj.plan as PlanTier)
              : targetPlan) || targetPlan;
          syncCreditsAndFinish(
            { ...userObj, provider: 'google' },
            resolvedPlan
          );
        } else {
          setError(
            getAuthError(language, data.code) ||
              (t.uiText.authModal.errorAuthenticatingWithGoogle)
          );
        }
      } catch {
        setError(
          t.uiText.authModal.serverConnectionError
        );
      } finally {
        setLoading(false);
      }
    },
    onError: () => {
      setError(
        t.uiText.authModal.googleAuthenticationWasCancelledOrFailed
      );
    },
  });

  if (!isOpen) return null;

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (isRegistering && password !== confirmPassword) {
      setError(
        t.uiText.authModal.passwordsDoNotMatch
      );
      return;
    }

    if (password.length < 6) {
      setError(
        t.uiText.authModal.passwordMustBeAtLeast6Characters
      );
      return;
    }

    setLoading(true);

    try {
      if (isRegistering) {
        const res = await fetch(`${API_BASE_URL}/api/auth/send-verification`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password, plan: targetPlan }),
        });

        const data = await res.json();

        if (!res.ok) {
          throw new AuthRequestError(
            getAuthError(language, data.code) ||
              (t.uiText.authModal.couldNotSendVerificationCode)
          );
        }

        if (!name) {
          const suggestedName = email.split('@')[0].replace(/[._-]/g, ' ');
          setName(
            suggestedName.charAt(0).toUpperCase() + suggestedName.slice(1)
          );
        }

        setResendCooldown(60);
        setVerifyStatus('idle');
        setStep('verify');
      } else {
        const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });

        const data = await res.json();

        if (!res.ok) {
          throw new AuthRequestError(
            getAuthError(language, data.code) ||
              (t.uiText.authModal.invalidCredentials)
          );
        }

        const userObj = (data.user || data) as Record<string, unknown>;
        const resolvedPlan =
          (typeof userObj.plan === 'string'
            ? (userObj.plan as PlanTier)
            : targetPlan) || targetPlan;
        syncCreditsAndFinish(
          { ...userObj, provider: 'email' },
          resolvedPlan
        );
      }
    } catch (err: unknown) {
      const message =
        err instanceof AuthRequestError
          ? err.message
          : t.uiText.authModal.errorProcessingRequest;
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);

    if (verifyStatus === 'error') {
      setVerifyStatus('idle');
      setError('');
    }

    if (value && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData
      .getData('text')
      .replace(/\D/g, '')
      .slice(0, 6);
    if (!pasted) return;
    const newOtp = [...otp];
    pasted.split('').forEach((char, idx) => {
      newOtp[idx] = char;
    });
    setOtp(newOtp);
    const nextIndex = Math.min(pasted.length, 5);
    otpRefs.current[nextIndex]?.focus();
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const code = otp.join('');
    if (code.length < 6) {
      setVerifyStatus('error');
      setError(
        t.uiText.authModal.pleaseEnterThe6DigitCode
      );
      return;
    }

    if (!name.trim()) {
      setVerifyStatus('error');
      setError(t.uiText.authModal.pleaseEnterYourName);
      return;
    }

    setLoading(true);
    setVerifyStatus('verifying');

    try {
      const res = await fetch(
        `${API_BASE_URL}/api/auth/verify-and-register`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email,
            code,
            name: name.trim(),
            plan: targetPlan,
          }),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new AuthRequestError(
          getAuthError(language, data.code) ||
            (t.uiText.authModal.invalidOrExpiredCode)
        );
      }

      const userObj = (data.user || data) as Record<string, unknown>;
      const resolvedPlan =
        (typeof userObj.plan === 'string'
          ? (userObj.plan as PlanTier)
          : targetPlan) || targetPlan;

      setVerifyStatus('success');

      setTimeout(() => {
        syncCreditsAndFinish(
          { ...userObj, name: userObj.name || name.trim(), provider: 'email' },
          resolvedPlan
        );
      }, 1200);
    } catch (err: unknown) {
      const message =
        err instanceof AuthRequestError
          ? err.message
          : t.uiText.authModal.verificationFailed;
      setVerifyStatus('error');
      setError(message);
      setLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (resendCooldown > 0 || loading) return;
    setError('');
    setVerifyStatus('idle');
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/send-verification`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, plan: targetPlan }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new AuthRequestError(getAuthError(language, data.code) ?? t.uiText.authModal.couldNotSendVerificationCode);
      }
      setResendCooldown(60);
      setOtp(['', '', '', '', '', '']);
    } catch (err: unknown) {
      const message =
        err instanceof AuthRequestError
          ? err.message
          : t.uiText.authModal.errorResendingCode;
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={styles.backdrop}
      role="dialog"
      aria-modal="true"
      aria-label={
        isRegistering
          ? t.uiText.authModal.createAccount
          : t.uiText.authModal.signIn
      }
    >
      <div className={styles.card}>
        <button
          type="button"
          onClick={onClose}
          className={styles.closeBtn}
          aria-label={t.uiText.authModal.closeModal}
        >
          ✕
        </button>

        {isRegistering && step === 'verify' ? (
          <div>
            <button
              type="button"
              disabled={loading || verifyStatus === 'success'}
              onClick={() => {
                setStep('credentials');
                setError('');
                setVerifyStatus('idle');
              }}
              className={styles.backLink}
            >
              ← {t.uiText.authModal.changeEmail}
            </button>

            <span className={styles.kicker}>{t.uiText.authModal.cempaAiAccountVerification}</span>
            <h2 className={styles.title}>
              {t.uiText.authModal.verifyYourEmail}
            </h2>
            <p className={styles.subtitle}>
              {t.uiText.authModal.weSentA6DigitCodeTo}
              <strong>{email}</strong>
            </p>

            {verifyStatus === 'verifying' && (
              <div className={styles.alertInfo}>
                {t.uiText.authModal.verifyingYourEmailCode}
              </div>
            )}

            {verifyStatus === 'success' && (
              <div className={styles.alertSuccess}>
                ✓{' '}
                {t.uiText.authModal.emailVerifiedSettingUpYourAccount}
              </div>
            )}

            {error && <div className={styles.alertError}>✕ {error}</div>}

            <form onSubmit={handleVerifySubmit} className={styles.formStack}>
              <div>
                <label className={styles.fieldLabel}>
                  {t.uiText.authModal.yourName}
                </label>
                <input
                  type="text"
                  required
                  disabled={loading || verifyStatus === 'success'}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={
                    t.uiText.authModal.howShouldWeCallYou
                  }
                  className={styles.inputControl}
                />
              </div>

              <div>
                <label className={styles.fieldLabel}>
                  {t.uiText.authModal.verificationCode}
                </label>
                <div className={styles.otpRow} onPaste={handleOtpPaste}>
                  {otp.map((digit, index) => (
                    <input
                      key={index}
                      ref={(el) => {
                        otpRefs.current[index] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      disabled={loading || verifyStatus === 'success'}
                      value={digit}
                      onChange={(e) => handleOtpChange(index, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(index, e)}
                      className={styles.otpInput}
                    />
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || verifyStatus === 'success'}
                className={`${styles.submitBtn} ${
                  verifyStatus === 'success' ? styles.submitBtnSuccess : ''
                }`}
              >
                {verifyStatus === 'success'
                  ? t.uiText.authModal.verified
                  : loading
                  ? t.uiText.authModal.verifying
                  : t.uiText.authModal.verifyContinue}
              </button>
            </form>

            <div className={styles.footerSwitch}>
              {resendCooldown > 0 ? (
                <span>
                  {t.uiText.authModal.resendCodeInS.replace('{0}', () => String(resendCooldown))}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleResendCode}
                  disabled={loading || verifyStatus === 'success'}
                  className={styles.inlineAction}
                >
                  {t.uiText.authModal.didnTReceiveItResendCode}
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            <span className={styles.kicker}>{t.uiText.authModal.cempaAiAccount}</span>
            <h2 className={styles.title}>
              {isRegistering
                ? t.uiText.authModal.createYourCempaAiAccount
                : t.uiText.authModal.signIn2}
            </h2>
            <p className={styles.subtitle}>
              {isRegistering
                ? t.uiText.authModal.selectedPlanCompleteSignUpToContinue.replace('{0}', () => t.plans[targetPlan])
                : t.uiText.authModal.enterYourCredentialsToAccessYourProjects}
            </p>

            <button
              type="button"
              onClick={() => handleGoogleLogin()}
              disabled={loading}
              className={styles.googleBtn}
            >
              <svg width="18" height="18" viewBox="0 0 24 24">
                <path
                  fill="#EA4335"
                  d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.5 1 3.7 3.6 1.9 7.3l3.7 2.9C6.5 7.2 9 5 12 5z"
                />
                <path
                  fill="#4285F4"
                  d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.8z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.6 14.8c-.2-.7-.4-1.5-.4-2.3s.2-1.6.4-2.3L1.9 7.3C.7 9.7 0 12.3 0 15s.7 5.3 1.9 7.7l3.7-2.9c-.6-1.5-1-3.2-1-5z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3 0-5.5-2.2-6.4-5.2L1.9 16C3.7 19.7 7.5 23 12 23z"
                />
              </svg>
              {t.uiText.authModal.continueWithGoogle}
            </button>

            <div className={styles.divider}>
              <div className={styles.dividerLine} />
              <span className={styles.dividerText}>
                {t.uiText.authModal.orWithEmail}
              </span>
            </div>

            {error && <div className={styles.alertError}>{error}</div>}

            <form onSubmit={handleCredentialsSubmit} className={styles.formStack}>
              <div>
                <label className={styles.fieldLabel}>
                  {t.uiText.authModal.emailAddress}
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.uiText.authModal.youExampleCom}
                  className={styles.inputControl}
                />
              </div>

              <div>
                <label className={styles.fieldLabel}>
                  {t.uiText.authModal.password}
                </label>
                <input
                  type="password"
                  required
                  autoComplete={
                    isRegistering ? 'new-password' : 'current-password'
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={styles.inputControl}
                />
              </div>

              {isRegistering && (
                <div>
                  <label className={styles.fieldLabel}>
                    {t.uiText.authModal.confirmPassword}
                  </label>
                  <input
                    type="password"
                    required
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className={styles.inputControl}
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className={styles.submitBtn}
              >
                {loading
                  ? t.uiText.authModal.processing
                  : isRegistering
                  ? t.uiText.authModal.continue
                  : t.uiText.authModal.signIn2}
              </button>
            </form>

            <div className={styles.footerSwitch}>
              {isRegistering ? (
                <p>
                  {t.uiText.authModal.alreadyHaveAnAccount}
                  <button
                    type="button"
                    onClick={() => {
                      setIsRegistering(false);
                      setError('');
                    }}
                    className={styles.inlineAction}
                  >
                    {t.uiText.authModal.signInHere}
                  </button>
                </p>
              ) : (
                <p>
                  {t.uiText.authModal.donTHaveAnAccount}
                  <button
                    type="button"
                    onClick={() => {
                      setIsRegistering(true);
                      setError('');
                    }}
                    className={styles.inlineAction}
                  >
                    {t.uiText.authModal.signUpFree}
                  </button>
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default AuthModal;
