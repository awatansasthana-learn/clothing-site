import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ShieldCheck, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

const CONSENT_KEY = 'zari_loom_analytics_consent_v1';
const VISITOR_KEY = 'zari_loom_visitor_anon_v1';
const SESSION_KEY = 'zari_loom_session_anon_v1';

type ConsentChoice = 'accepted' | 'essential_only' | null;

function generateAnonId(prefix: string): string {
  const bytes = new Uint8Array(12);
  window.crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex}`;
}

function getOrCreateVisitorHash(): string {
  let id = window.localStorage.getItem(VISITOR_KEY);
  if (!id || id.length < 10) {
    id = generateAnonId('vis');
    window.localStorage.setItem(VISITOR_KEY, id);
  }
  return id;
}

function getOrCreateAnalyticsSessionId(): string {
  let id = window.sessionStorage.getItem(SESSION_KEY);
  if (!id || id.length < 10) {
    id = generateAnonId('ses');
    window.sessionStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

function detectDeviceCategory(): 'desktop' | 'mobile' | 'tablet' {
  const w = window.innerWidth;
  if (w < 768) return 'mobile';
  if (w < 1024) return 'tablet';
  return 'desktop';
}

function detectTrafficSource(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const utmSource = params.get('utm_source');
    if (utmSource) return utmSource.slice(0, 60);
    if (document.referrer) {
      const refUrl = new URL(document.referrer);
      if (refUrl.hostname && refUrl.hostname !== window.location.hostname) {
        return refUrl.hostname;
      }
    }
  } catch {
    // fallback to Direct
  }
  return 'Direct';
}

function detectRegion(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz) return tz.replace(/_/g, ' ');
  } catch {
    // ignore
  }
  return 'India';
}

export function hasAnalyticsConsent(): boolean {
  try {
    return window.localStorage.getItem(CONSENT_KEY) === 'accepted';
  } catch {
    return false;
  }
}

export async function emitFirstPartyAnalyticsEvent(payload: {
  eventType:
    | 'page_view'
    | 'product_view'
    | 'category_view'
    | 'add_to_cart'
    | 'checkout_start'
    | 'purchase'
    | 'heartbeat';
  path: string;
  productId?: number;
  productSlug?: string;
  categorySlug?: string;
  revenuePaise?: number;
  durationSeconds?: number;
}) {
  if (typeof window === 'undefined') return;
  if (window.location.pathname.startsWith('/admin')) return;
  if (!hasAnalyticsConsent()) return;

  try {
    const sessionId = getOrCreateAnalyticsSessionId();
    const visitorHash = getOrCreateVisitorHash();
    await fetch('/api/analytics/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        sessionId,
        visitorHash,
        trafficSource: detectTrafficSource(),
        deviceCategory: detectDeviceCategory(),
        region: detectRegion(),
        ...payload,
      }),
    });
  } catch {
    // Non-blocking first-party analytics
  }
}

export function AnalyticsTracker() {
  const location = useLocation();
  const { storeSettings } = useStore();
  const sessionStartRef = useRef<number>(Date.now());
  const [consent, setConsent] = useState<ConsentChoice>(() => {
    try {
      const saved = window.localStorage.getItem(CONSENT_KEY);
      if (saved === 'accepted' || saved === 'essential_only') return saved;
    } catch {
      // ignore
    }
    return null;
  });

  const isAdminRoute = location.pathname.startsWith('/admin');
  const analyticsActive =
    !isAdminRoute &&
    consent === 'accepted' &&
    storeSettings.analyticsEnabled !== false;

  // Track route changes as page_view + product_view / category_view / checkout_start
  useEffect(() => {
    if (!analyticsActive) return;

    const path = location.pathname;
    const durationSeconds = Math.max(
      0,
      Math.round((Date.now() - sessionStartRef.current) / 1000),
    );

    emitFirstPartyAnalyticsEvent({
      eventType: 'page_view',
      path,
      durationSeconds,
    });

    if (path.startsWith('/products/') || path.startsWith('/product/')) {
      const slug = path.replace(/^\/products?\//, '').split('/')[0];
      if (slug) {
        emitFirstPartyAnalyticsEvent({
          eventType: 'product_view',
          path,
          productSlug: slug,
          durationSeconds,
        });
      }
    } else if (path.startsWith('/collections/')) {
      const slug = path.replace('/collections/', '').split('/')[0];
      if (slug) {
        emitFirstPartyAnalyticsEvent({
          eventType: 'category_view',
          path,
          categorySlug: slug,
          durationSeconds,
        });
      }
    } else if (path === '/checkout') {
      emitFirstPartyAnalyticsEvent({
        eventType: 'checkout_start',
        path,
        durationSeconds,
      });
    }
  }, [analyticsActive, location.pathname, location.search]);

  // Periodic heartbeat (every 60s) to keep live active session count accurate & update duration
  useEffect(() => {
    if (!analyticsActive) return;
    const timer = window.setInterval(() => {
      const durationSeconds = Math.max(
        0,
        Math.round((Date.now() - sessionStartRef.current) / 1000),
      );
      emitFirstPartyAnalyticsEvent({
        eventType: 'heartbeat',
        path: window.location.pathname,
        durationSeconds,
      });
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [analyticsActive]);

  const chooseConsent = (choice: 'accepted' | 'essential_only') => {
    try {
      window.localStorage.setItem(CONSENT_KEY, choice);
    } catch {
      // ignore
    }
    setConsent(choice);
  };

  if (isAdminRoute || consent !== null || storeSettings.analyticsEnabled === false) {
    return null;
  }

  return (
    <aside
      role="dialog"
      aria-label="Privacy and analytics consent"
      className="fixed bottom-4 right-4 z-40 max-w-sm bg-[#FFFCF8] border border-[#E8D9C5] shadow-[0_14px_34px_rgba(48,37,31,0.14)] p-4 text-[#30251F]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.12em] uppercase text-[#B69A68]">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>Boutique Privacy Notice</span>
        </div>
        <button
          type="button"
          onClick={() => chooseConsent('essential_only')}
          aria-label="Use essential cookies only"
          className="text-[#30251F]/50 hover:text-[#30251F] p-0.5"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-[#30251F]/75">
        We use privacy-conscious, anonymized first-party analytics to understand
        which matching sets resonate most. No personal details are sold or
        shared.
      </p>
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => chooseConsent('accepted')}
          className="flex-1 px-3 py-2 bg-[#30251F] text-[#FFFCF8] text-[11px] font-medium tracking-[0.12em] uppercase hover:bg-[#46362E] transition-colors"
        >
          Accept Analytics
        </button>
        <button
          type="button"
          onClick={() => chooseConsent('essential_only')}
          className="px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2] text-[#30251F]/80 text-[11px] font-medium tracking-[0.1em] uppercase hover:border-[#B69A68] transition-colors"
        >
          Essential Only
        </button>
      </div>
    </aside>
  );
}
