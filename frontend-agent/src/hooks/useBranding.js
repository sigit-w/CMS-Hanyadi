import { useEffect, useState } from 'react';
import { getPublicBrandingCms } from '../api.js';

export const FALLBACK_BRANDING = { name: 'Bank Soal', logo_url: null };

function setMeta(name, content) {
  let el = document.querySelector(`meta[name="${name}"], meta[property="${name}"]`);
  if (!el) {
    el = document.createElement('meta');
    if (name.startsWith('og:')) el.setAttribute('property', name); else el.setAttribute('name', name);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function useBrandingCms() {
  const [branding, setBranding] = useState(FALLBACK_BRANDING);
  useEffect(() => {
    let active = true;
    getPublicBrandingCms()
      .then((data) => {
        if (!active) return;
        const b = data?.branding ?? data ?? {};
        const next = { name: b.name || FALLBACK_BRANDING.name, logo_url: b.logo_url || null };
        setBranding(next);
        const title = `CMS ${next.name}`;
        document.title = title;
        setMeta('application-name', next.name);
        setMeta('apple-mobile-web-app-title', next.name);
        setMeta('description', `CMS ${next.name}`);
        setMeta('og:title', title);
        setMeta('og:site_name', next.name);
      })
      .catch(() => { if (active) document.title = `CMS ${FALLBACK_BRANDING.name}`; });
    return () => { active = false; };
  }, []);
  return branding;
}
