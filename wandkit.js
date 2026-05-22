// WandKit JS SDK — lightweight browser client for the WandKit referral API.
// No build step, no dependencies. Drop in via `<script type="module">`.

const DEFAULT_BASE_URL = 'https://api.wandkit.flabic.com';

export function createWandKit({ baseUrl = DEFAULT_BASE_URL } = {}) {
  async function getReferral(shortPath) {
    const url = `${baseUrl}/api/v1/referrals/${encodeURIComponent(shortPath)}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) {
      throw new Error(`WandKit getReferral failed: ${res.status} ${res.statusText}`);
    }
    return res.json();
  }

  function collectFingerprint() {
    const payload = {};
    const set = (key, value) => {
      if (value !== undefined && value !== null && value !== '') payload[key] = value;
    };

    set('user_agent', navigator.userAgent);
    set('language', navigator.language);
    if (Array.isArray(navigator.languages) && navigator.languages.length) {
      set('languages', navigator.languages.slice(0, 20));
    }
    try {
      set('timezone', Intl.DateTimeFormat().resolvedOptions().timeZone);
    } catch {}
    set('timezone_offset_minutes', -new Date().getTimezoneOffset());
    set('platform', navigator.platform);
    if (window.screen) {
      set('screen_width', window.screen.width);
      set('screen_height', window.screen.height);
    }
    set('viewport_width', window.innerWidth);
    set('viewport_height', window.innerHeight);
    set('device_pixel_ratio', window.devicePixelRatio);
    set('client_timestamp', new Date().toISOString());

    return payload;
  }

  async function sendFingerprint(referralId, extra) {
    const body = { referral_id: referralId, ...collectFingerprint() };
    if (extra && typeof extra === 'object') body.extra = extra;

    const res = await fetch(`${baseUrl}/api/v1/referrals/fingerprint`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      throw new Error(`WandKit sendFingerprint failed: ${res.status} ${res.statusText}`);
    }
  }

  function pickStoreUrl({ iosUrl, androidUrl, fallbackUrl }) {
    const ua = navigator.userAgent || '';
    if (/iPad|iPhone|iPod/.test(ua) && iosUrl) return iosUrl;
    if (/Android/i.test(ua) && androidUrl) return androidUrl;
    return fallbackUrl || iosUrl || androidUrl;
  }

  async function redirectToStore({ shortPath, referralId, iosUrl, androidUrl, fallbackUrl }) {
    let id = referralId;
    if (!id && shortPath) {
      try {
        const info = await getReferral(shortPath);
        id = info.referral_id;
      } catch (err) {
        console.warn('[wandkit] getReferral failed before fingerprint:', err);
      }
    }
    if (id) {
      try {
        await sendFingerprint(id);
      } catch (err) {
        console.warn('[wandkit] sendFingerprint failed, continuing to redirect:', err);
      }
    }
    const url = pickStoreUrl({ iosUrl, androidUrl, fallbackUrl });
    if (!url) throw new Error('WandKit redirectToStore: no store URL provided');
    window.location.href = url;
  }

  return { getReferral, sendFingerprint, redirectToStore };
}

export default createWandKit;
