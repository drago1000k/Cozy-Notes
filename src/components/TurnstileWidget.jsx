import { useEffect, useRef, useState } from 'react';

const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let scriptLoadPromise = null;

function sanitizeEnv(value) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/^["']|["']$/g, '').trim();
}

function loadTurnstileScript() {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (scriptLoadPromise) return scriptLoadPromise;

  scriptLoadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${SCRIPT_SRC}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(window.turnstile), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Turnstile')), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(window.turnstile);
    script.onerror = () => {
      scriptLoadPromise = null;
      reject(new Error('Failed to load Turnstile'));
    };
    document.head.appendChild(script);
  });

  return scriptLoadPromise;
}

export default function TurnstileWidget({ onTokenChange, resetKey = 0 }) {
  const siteKey = sanitizeEnv(import.meta.env.VITE_TURNSTILE_SITE_KEY);
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const onTokenChangeRef = useRef(onTokenChange);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    onTokenChangeRef.current = onTokenChange;
  }, [onTokenChange]);

  useEffect(() => {
    if (!siteKey) return;
    let active = true;

    loadTurnstileScript()
      .then((turnstile) => {
        if (!active || !containerRef.current || !turnstile) return;
        if (widgetIdRef.current !== null) return;

        widgetIdRef.current = turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: 'light',
          size: 'flexible',
          callback: (token) => {
            onTokenChangeRef.current?.(token || '');
          },
          'expired-callback': () => {
            onTokenChangeRef.current?.('');
          },
          'error-callback': () => {
            onTokenChangeRef.current?.('');
          },
        });
      })
      .catch(() => {
        if (active) setLoadError(true);
      });

    return () => {
      active = false;
      if (widgetIdRef.current !== null && typeof window !== 'undefined' && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignore cleanup errors
        }
        widgetIdRef.current = null;
      }
    };
  }, [siteKey]);

  // Reset single-use token whenever parent bumps resetKey
  useEffect(() => {
    if (resetKey === 0) return;
    onTokenChangeRef.current?.('');
    if (widgetIdRef.current !== null && typeof window !== 'undefined' && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {
        // Ignore reset errors
      }
    }
  }, [resetKey]);

  if (!siteKey) {
    return (
      <div
        className="px-3 py-2 rounded-xl text-xs font-semibold font-['Nunito'] text-center border"
        style={{
          background: 'rgba(180, 83, 9, 0.08)',
          borderColor: 'rgba(180, 83, 9, 0.25)',
          color: '#78350F',
        }}
      >
        Human verification is not configured yet (missing VITE_TURNSTILE_SITE_KEY).
      </div>
    );
  }

  if (loadError) {
    return (
      <div
        className="px-3 py-2 rounded-xl text-xs font-semibold font-['Nunito'] text-center border"
        style={{
          background: '#FEF2F2',
          borderColor: '#FECACA',
          color: '#991B1B',
        }}
      >
        Could not load verification widget. Please check your connection or ad blocker.
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="w-full min-h-[65px] rounded-xl overflow-hidden flex items-center justify-center"
    />
  );
}
