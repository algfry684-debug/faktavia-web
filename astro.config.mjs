import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Synthetic publication fixture: this branch must never build for production.
if (process.env.VERCEL_ENV === 'production' || process.env.CF_PAGES === '1') throw new Error('QA publication fixture: preview only');
import { validateVercelNewsroom } from './scripts/validate-vercel-newsroom.mjs';

// Cloudflare has its own isolated development checks below.
if (process.env.CF_PAGES !== '1') validateVercelNewsroom(process.env);

// This Pages project is reserved for the development branch.
if (process.env.CF_PAGES === '1') {
  if (process.env.CF_PAGES_BRANCH !== 'dev/faktavia-genz') {
    throw new Error('Cloudflare preview requires the Faktavia development branch');
  }
  if (process.env.PUBLIC_NEWSROOM_URL !== 'https://orxufhuidjlxuimrujns.supabase.co') {
    throw new Error('Cloudflare preview requires faktavia-dev');
  }
  const key = process.env.PUBLIC_NEWSROOM_KEY || '';
  let legacyAnon = false;
  if (key.split('.').length === 3) {
    try {
      const claims = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString());
      legacyAnon = claims.role === 'anon' && claims.ref === 'orxufhuidjlxuimrujns';
    } catch {
      // Reject malformed legacy keys before embedding them in static HTML.
    }
  }
  if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key) && !legacyAnon) {
    throw new Error('Cloudflare preview requires a public Supabase client key');
  }
  process.env.VERCEL_ENV = 'preview';
}

// Alamat website kamu. Dipakai untuk sitemap, RSS, dan link share.
export default defineConfig({
  site: 'https://faktavia.web.id',
  trailingSlash: 'always',
  integrations: [sitemap({ filter: (page) => !/^\/(?:admin|newsroom|cari|tersimpan)(?:\/|$)/.test(new URL(page).pathname) })],
});
