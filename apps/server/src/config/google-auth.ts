import type {CommunityConfig} from './community.js';

export const GOOGLE_AUTH_ENDPOINTS={
 authorize:'https://accounts.google.com/o/oauth2/v2/auth',
 token:'https://oauth2.googleapis.com/token',
 jwks:'https://www.googleapis.com/oauth2/v3/certs',
 issuers:['https://accounts.google.com','accounts.google.com'],
};
export function loadGoogleAuthConfig(community:CommunityConfig,source:Readonly<Record<string,string|undefined>>=process.env){
 const clientId=source.GOOGLE_CLIENT_ID?.trim()??'',clientSecret=source.GOOGLE_CLIENT_SECRET?.trim()??'';
 const origin=source.GOOGLE_OAUTH_ORIGIN?.trim()||(source.NODE_ENV==='production'?'https://www.dallabusan.com':'http://localhost:5173');
 let valid=false;
 try{const url=new URL(origin);valid=url.origin===origin&&community.origins.includes(origin)&&(url.protocol==='https:'||source.NODE_ENV!=='production'&&url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname));}catch{/* Invalid configuration stays disabled. */}
 return {enabled:community.enabled&&valid&&source.NODE_ENV!=='test'&&source.GOOGLE_OAUTH_ENABLED!=='false'&&/^\d+-[a-zA-Z0-9-]+\.apps\.googleusercontent\.com$/.test(clientId)&&clientSecret.length>=16,
  clientId,clientSecret,origin,callback:origin+'/api/community/auth/google/callback'};
}
export type GoogleAuthConfig=ReturnType<typeof loadGoogleAuthConfig>;
