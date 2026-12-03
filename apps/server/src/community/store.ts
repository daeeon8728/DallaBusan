import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, chmodSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { CommunityPostSchema, type CommunityPost } from '@trip-fit/domain';
import {GoogleFlowSchema,type GoogleFlow} from './google-data.js';
import {createLoungeStore,loungeTables} from './lounge-store.js';

const User = z.object({ id: z.string(), username: z.string(), nickname: z.string(), password: z.string(), recovery: z.string() });
const Session = z.object({ user_id: z.string(), expires: z.number() });
const Progress = z.object({ stepId: z.string(), method: z.enum(['manual', 'location']), completedAt: z.string() });
export function createCommunityStore(filename: string) {
  if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(filename);
  if (filename !== ':memory:') { try { chmodSync(filename, 0o600); } catch { /* POSIX permissions may not exist on Windows. */ } }
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS members(id TEXT PRIMARY KEY,username TEXT UNIQUE NOT NULL,nickname TEXT NOT NULL,password TEXT NOT NULL,recovery TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS member_sessions(hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS quest_progress(user_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,version TEXT NOT NULL,step_id TEXT NOT NULL,method TEXT NOT NULL,completed_at TEXT NOT NULL,PRIMARY KEY(user_id,version,step_id));
    CREATE TABLE IF NOT EXISTS community_posts(id TEXT PRIMARY KEY,author_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,target TEXT NOT NULL,kind TEXT NOT NULL,locale TEXT NOT NULL,visited_on TEXT NOT NULL,text TEXT NOT NULL,status TEXT NOT NULL,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS community_target ON community_posts(target,status,created_at);
    CREATE TABLE IF NOT EXISTS community_reports(id TEXT PRIMARY KEY,post_id TEXT NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,user_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,reason TEXT NOT NULL,created_at TEXT NOT NULL,UNIQUE(post_id,user_id));
    CREATE TABLE IF NOT EXISTS community_limits(key TEXT PRIMARY KEY,count INTEGER NOT NULL,started INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS google_identities(subject TEXT PRIMARY KEY,user_id TEXT UNIQUE NOT NULL REFERENCES members(id) ON DELETE CASCADE);
    CREATE TABLE IF NOT EXISTS google_flows(state_hash TEXT PRIMARY KEY,browser_hash TEXT NOT NULL,data TEXT NOT NULL,expires INTEGER NOT NULL);`);
  const publicPostSelect = `SELECT p.id,p.author_id AS authorId,p.target,p.kind,p.locale,p.visited_on AS visitedOn,p.text,p.status,p.created_at AS createdAt,p.updated_at AS updatedAt,m.nickname FROM community_posts p JOIN members m ON m.id=p.author_id`;
  function transaction<T>(work: () => T): T { db.exec('BEGIN IMMEDIATE'); try { const value = work(); db.exec('COMMIT'); return value; } catch (e) { db.exec('ROLLBACK'); throw e; } }
  db.exec(loungeTables('members').join(';')+';');
  return {
    ...createLoungeStore(async(sql,params)=>{const ordered:Array<string|number|null>=[];const text=sql.replace(/\$(\d+)/g,(_match,index:string)=>{const value=params[Number(index)-1];if(value===undefined)throw Error('Missing SQL parameter');ordered.push(value);return '?';});return db.prepare(text).all(...ordered);},'members'),
    saveGoogleFlow(stateHash:string,browserHash:string,flow:GoogleFlow,expires:number){transaction(()=>{db.prepare('DELETE FROM google_flows WHERE expires<=?').run(Date.now());db.prepare('INSERT INTO google_flows VALUES(?,?,?,?)').run(stateHash,browserHash,JSON.stringify(GoogleFlowSchema.parse(flow)),expires);});},
    consumeGoogleFlow(stateHash:string,browserHash:string,now:number){const row=db.prepare('DELETE FROM google_flows WHERE state_hash=? AND browser_hash=? AND expires>? RETURNING data').get(stateHash,browserHash,now);return row&&typeof row.data==='string'?GoogleFlowSchema.parse(JSON.parse(row.data)):null;},
    googleSubject(userId:string){const row=db.prepare('SELECT subject FROM google_identities WHERE user_id=?').get(userId);return row?z.object({subject:z.string()}).parse(row).subject:null;},
    googleUser(subject:string){const row=db.prepare('SELECT m.* FROM members m JOIN google_identities g ON g.user_id=m.id WHERE g.subject=?').get(subject);return row?User.parse(row):null;},
    linkGoogle(userId:string,subject:string){return transaction(()=>{db.prepare('INSERT INTO google_identities VALUES(?,?) ON CONFLICT DO NOTHING').run(subject,userId);return this.googleSubject(userId)===subject;});},
    registerGoogle(subject:string,username:string,nickname:string){return transaction(()=>{const existing=this.googleUser(subject);if(existing)return existing;const user=this.register(username,nickname,'oauth-only:'+randomUUID(),'oauth-only:'+randomUUID());db.prepare('INSERT INTO google_identities VALUES(?,?)').run(subject,user.id);return user;});},
    progressFor(userId:string,versions:string[]){
      if(!versions.length)return [];
      return db.prepare('SELECT version,step_id AS stepId,method,completed_at AS completedAt FROM quest_progress WHERE user_id=? AND version IN ('+versions.map(()=>'?').join(',')+')').all(userId,...versions).map(row=>Progress.extend({version:z.string()}).parse(row));
    },
    provisionDemo(username:string,nickname:string,password:string,recovery:string,records:Array<{version:string;stepId:string;completedAt:string}>) {
      return transaction(()=>{
        let user=this.user(username);
        if(user&&user.password!==password)throw Error('owner-account-conflict');
        if(!user)user=this.register(username,nickname,password,recovery);
        const insert=db.prepare('INSERT INTO quest_progress VALUES(?,?,?,?,?) ON CONFLICT(user_id,version,step_id) DO NOTHING');
        for(const row of records)insert.run(user.id,row.version,row.stepId,'manual',row.completedAt);
        return user;
      });
    },
    ready: ():void => {},
    close: () => db.close(),
    user(username: string) { const row = db.prepare('SELECT * FROM members WHERE username=?').get(username); return row ? User.parse(row) : null; },
    userById(id: string) { const row = db.prepare('SELECT * FROM members WHERE id=?').get(id); return row ? User.parse(row) : null; },
    register(username: string, nickname: string, password: string, recovery: string) { const id = randomUUID();const result=db.prepare('INSERT INTO members VALUES(?,?,?,?,?) ON CONFLICT(username) DO NOTHING').run(id, username, nickname, password, recovery);if(result.changes!==1)throw Error('username-unavailable'); return User.parse({ id, username, nickname, password, recovery }); },
    newSession(hash: string, userId: string, now: number, expectedPassword?:string) { return transaction(() => {if(expectedPassword&&db.prepare('SELECT password FROM members WHERE id=?').get(userId)?.password!==expectedPassword)return false; db.prepare('DELETE FROM member_sessions WHERE expires<=?').run(now); db.prepare('DELETE FROM member_sessions WHERE user_id=? AND hash NOT IN (SELECT hash FROM member_sessions WHERE user_id=? ORDER BY expires DESC LIMIT 4)').run(userId,userId); db.prepare('INSERT INTO member_sessions VALUES(?,?,?)').run(hash, userId, now + 7 * 86400000); return true; }); },
    session(hash: string, now: number) { const row = db.prepare('SELECT * FROM member_sessions WHERE hash=?').get(hash); if (!row) return null; const session = Session.parse(row); if (session.expires <= now) { db.prepare('DELETE FROM member_sessions WHERE hash=?').run(hash); return null; } return this.userById(session.user_id); },
    logout(hash: string) { db.prepare('DELETE FROM member_sessions WHERE hash=?').run(hash); },
    changePassword(id: string, password: string, recovery: string, expectedRecovery: string) { return transaction(() => { const result=db.prepare('UPDATE members SET password=?,recovery=? WHERE id=? AND recovery=?').run(password, recovery, id, expectedRecovery); if(result.changes!==1)return false; db.prepare('DELETE FROM member_sessions WHERE user_id=?').run(id); return true; }); },
    deleteAccount(id: string) { db.prepare('DELETE FROM members WHERE id=?').run(id); },
    takeLimit(key: string, maximum: number, windowMs: number, now: number) { return transaction(() => { db.prepare('DELETE FROM community_limits WHERE started<=?').run(now - 3600000); db.prepare('DELETE FROM community_limits WHERE key=? AND started<=?').run(key,now-windowMs); const row = db.prepare('SELECT count FROM community_limits WHERE key=?').get(key); if (row && typeof row.count === 'number' && row.count >= maximum) return false; const total = db.prepare('SELECT COUNT(*) AS n FROM community_limits').get()?.n; if (!row && typeof total === 'number' && total >= 10000) return false; db.prepare('INSERT INTO community_limits VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1').run(key, now); return true; }); },
    progress(userId: string, version: string) { return db.prepare('SELECT step_id AS stepId,method,completed_at AS completedAt FROM quest_progress WHERE user_id=? AND version=? ORDER BY completed_at').all(userId, version).map(row => Progress.parse(row)); },
    complete(userId: string, version: string, stepId: string, method: 'manual' | 'location', now: string) { db.prepare(`INSERT INTO quest_progress VALUES(?,?,?,?,?) ON CONFLICT(user_id,version,step_id) DO UPDATE SET method=CASE WHEN excluded.method='location' THEN 'location' ELSE quest_progress.method END`).run(userId, version, stepId, method, now); },
    posts(target: string, viewer: string, page: number) { const filter = ` WHERE p.target=? AND (p.status='published' OR p.author_id=?)`; const total = z.object({ n: z.number() }).parse(db.prepare('SELECT COUNT(*) AS n FROM community_posts p' + filter).get(target, viewer)).n; return { items: db.prepare(publicPostSelect + filter + ' ORDER BY p.created_at DESC,p.id LIMIT 12 OFFSET ?').all(target, viewer, (page - 1) * 12).map(row => CommunityPostSchema.parse(row)), total, page }; },
    post(id: string) { const row = db.prepare(publicPostSelect + ' WHERE p.id=?').get(id); return row ? CommunityPostSchema.parse(row) : null; },
    savePost(input: Omit<CommunityPost, 'nickname' | 'status'>) { db.prepare(`INSERT INTO community_posts VALUES(?,?,?,?,?,?,?,'pending',?,?) ON CONFLICT(id) DO UPDATE SET kind=excluded.kind,locale=excluded.locale,visited_on=excluded.visited_on,text=excluded.text,status='pending',updated_at=excluded.updated_at`).run(input.id,input.authorId,input.target,input.kind,input.locale,input.visitedOn,input.text,input.createdAt,input.updatedAt); },
    deletePost(id: string) { db.prepare('DELETE FROM community_posts WHERE id=?').run(id); },
    report(postId: string, userId: string, reason: string, now: string) { db.prepare('INSERT OR IGNORE INTO community_reports VALUES(?,?,?,?,?)').run(randomUUID(),postId,userId,reason,now); },
    queue() { return { items: db.prepare(publicPostSelect + ` WHERE p.status IN ('pending','hidden') OR p.id IN (SELECT post_id FROM community_reports) ORDER BY p.updated_at DESC LIMIT 100`).all().map(row => CommunityPostSchema.parse(row)), reports: db.prepare('SELECT id,post_id AS postId,reason,created_at AS createdAt FROM community_reports ORDER BY created_at DESC LIMIT 100').all() }; },
    moderate(id: string, status: 'published' | 'hidden') { transaction(() => { db.prepare('UPDATE community_posts SET status=?,updated_at=? WHERE id=?').run(status,new Date().toISOString(),id); db.prepare('DELETE FROM community_reports WHERE post_id=?').run(id); }); },
  };
}
export type CommunityStore = ReturnType<typeof createCommunityStore>;
export type CommunityRepository = { [K in keyof CommunityStore]: (...args: Parameters<CommunityStore[K]>) => Awaited<ReturnType<CommunityStore[K]>> | Promise<Awaited<ReturnType<CommunityStore[K]>>> };
