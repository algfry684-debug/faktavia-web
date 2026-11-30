// Build-time only; no credential values are logged.
const DEV_REF = 'orxufhuidjlxuimrujns';

export function validateVercelNewsroom(env) {
  if (!['preview', 'production'].includes(env.VERCEL_ENV)) return;
  const url = env.PUBLIC_NEWSROOM_URL || '';
  const key = env.PUBLIC_NEWSROOM_KEY || '';
  if (!url && !key) return; // A site without CMS bindings is not a complete launch candidate.
  if (!url || !key) throw new Error('Newsroom requires both public Supabase bindings');
  const match = /^https:\/\/([a-z0-9]+)\.supabase\.co\/?$/.exec(url);
  if (!match) throw new Error('Newsroom requires a valid hosted Supabase project URL');
  const ref = match[1];
  if (env.VERCEL_ENV === 'production' && ref === DEV_REF) {
    throw new Error('Development database cannot be used in production before approved cutover');
  }
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return;
  let claims;
  try {
    if (key.split('.').length === 3) claims = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString());
  } catch {}
  if (claims?.role !== 'anon' || claims?.ref !== ref) {
    throw new Error('Newsroom requires a matching public Supabase client key');
  }
}
