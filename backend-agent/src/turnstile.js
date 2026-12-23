import { config } from './config.js';

export function isTurnstileEnabled() {
  return Boolean(config.auth.turnstileSecretKey);
}

export async function verifyTurnstile(token, remoteIp = '') {
  const secret = config.auth.turnstileSecretKey;
  if (!secret) return true;
  if (!token || typeof token !== 'string') return false;
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (remoteIp) body.set('remoteip', String(remoteIp));
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(5000)
    });
    const data = await response.json().catch(() => ({}));
    return data?.success === true;
  } catch (error) {
    console.error('Turnstile verification failed:', error?.message ?? error);
    return false;
  }
}
