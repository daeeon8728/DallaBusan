import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function loadCommunityConfig(readOnly = false, source: Readonly<Record<string, string | undefined>> = process.env) {
  const local = source.NODE_ENV !== 'production';
  const origins = (source.COMMUNITY_ALLOWED_ORIGINS?.trim() || (local ? 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:3001,http://127.0.0.1:3001,http://127.0.0.1:4317' : '')).split(',').map(s => s.trim()).filter(Boolean);
  const valid = origins.length > 0 && origins.every(s => {
    try { const u = new URL(s); return u.origin === s && (u.protocol === 'https:' || u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)); } catch { return false; }
  });
  const connectionString=source.COMMUNITY_DATABASE_URL?.trim()||source.COMMUNITY_DATABASE_DATABASE_URL?.trim()||source.POSTGRES_URL?.trim()||'';
  let remote=false;
  if(connectionString){try{const url=new URL(connectionString);remote=['postgres:','postgresql:'].includes(url.protocol)&&url.hostname.endsWith('.neon.tech')&&Boolean(url.username&&url.password)&&url.searchParams.get('sslmode')==='require';}catch{/* Invalid credentials fail closed without logging them. */}}
  return {
    enabled: ((!readOnly&&source.VERCEL!=='1')||remote) && (!connectionString||remote) && source.COMMUNITY_ENABLED !== 'false' && (local || source.COMMUNITY_ENABLED === 'true') && valid,
    connectionString:remote?connectionString:null,
    vercel:source.VERCEL==='1',
    origins: valid ? origins : [],
    filename: source.NODE_ENV === 'test' ? ':memory:' : resolve(fileURLToPath(new URL('../../../../', import.meta.url)), source.COMMUNITY_STORAGE_PATH || 'var/community/community.sqlite'),
  };
}
export type CommunityConfig = ReturnType<typeof loadCommunityConfig>;
