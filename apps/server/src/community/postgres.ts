import {neon} from '@neondatabase/serverless';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {CommunityPostSchema,type CommunityPost} from '@trip-fit/domain';
import type {CommunityRepository} from './store.js';
import {GoogleFlowSchema} from './google-data.js';
import {createLoungeStore,loungeTables} from './lounge-store.js';

type SqlValue=string|number|null;
export type SqlCommand={text:string;params?:SqlValue[]};
export interface MemberSql {
 query(text:string,params?:SqlValue[]):Promise<unknown>;
 transaction(commands:SqlCommand[]):Promise<unknown>;
}
const Rows=z.array(z.record(z.string(),z.unknown()));
const User=z.object({id:z.string(),username:z.string(),nickname:z.string(),password:z.string(),recovery:z.string()});
const Progress=z.object({stepId:z.string(),method:z.enum(['manual','location']),completedAt:z.string()});
const schema=[
 `CREATE TABLE IF NOT EXISTS db_members(id TEXT PRIMARY KEY,username TEXT UNIQUE NOT NULL,nickname TEXT NOT NULL,password TEXT NOT NULL,recovery TEXT NOT NULL)`,
 `CREATE TABLE IF NOT EXISTS db_member_sessions(hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES db_members(id) ON DELETE CASCADE,expires BIGINT NOT NULL)`,
 `CREATE TABLE IF NOT EXISTS db_quest_progress(user_id TEXT NOT NULL REFERENCES db_members(id) ON DELETE CASCADE,version TEXT NOT NULL,step_id TEXT NOT NULL,method TEXT NOT NULL CHECK(method IN ('manual','location')),completed_at TEXT NOT NULL,PRIMARY KEY(user_id,version,step_id))`,
 `CREATE TABLE IF NOT EXISTS db_community_posts(id TEXT PRIMARY KEY,author_id TEXT NOT NULL REFERENCES db_members(id) ON DELETE CASCADE,target TEXT NOT NULL,kind TEXT NOT NULL,locale TEXT NOT NULL,visited_on TEXT NOT NULL,text TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN ('pending','published','hidden')),created_at TEXT NOT NULL,updated_at TEXT NOT NULL)`,
 `CREATE INDEX IF NOT EXISTS db_community_target ON db_community_posts(target,status,created_at)`,
 `CREATE TABLE IF NOT EXISTS db_community_reports(id TEXT PRIMARY KEY,post_id TEXT NOT NULL REFERENCES db_community_posts(id) ON DELETE CASCADE,user_id TEXT NOT NULL REFERENCES db_members(id) ON DELETE CASCADE,reason TEXT NOT NULL,created_at TEXT NOT NULL,UNIQUE(post_id,user_id))`,
 `CREATE TABLE IF NOT EXISTS db_community_limits(key TEXT PRIMARY KEY,count INTEGER NOT NULL,started BIGINT NOT NULL)`,
 `CREATE TABLE IF NOT EXISTS db_google_identities(subject TEXT PRIMARY KEY,user_id TEXT UNIQUE NOT NULL REFERENCES db_members(id) ON DELETE CASCADE)`,
 `CREATE TABLE IF NOT EXISTS db_google_flows(state_hash TEXT PRIMARY KEY,browser_hash TEXT NOT NULL,data TEXT NOT NULL,expires BIGINT NOT NULL)`,
 ...loungeTables('db_members'),
];
const posts=`SELECT p.id,p.author_id AS "authorId",p.target,p.kind,p.locale,p.visited_on AS "visitedOn",p.text,p.status,p.created_at AS "createdAt",p.updated_at AS "updatedAt",m.nickname FROM db_community_posts p JOIN db_members m ON m.id=p.author_id`;
function neonSql(connectionString:string):MemberSql {
 const sql=neon(connectionString);
 return {
  query:(text,params=[])=>sql.query(text,params,{fetchOptions:{signal:AbortSignal.timeout(15000)}}),
  transaction:commands=>sql.transaction(commands.map(c=>sql.query(c.text,c.params??[])),{fetchOptions:{signal:AbortSignal.timeout(15000)}}),
 };
}
export function createPostgresCommunityStore(connectionString:string,db:MemberSql=neonSql(connectionString)):CommunityRepository {
 let initialization:Promise<void>|undefined;
 async function ready(){
  initialization??=db.transaction([{text:'SELECT pg_advisory_xact_lock(62473001)'},...schema.map(text=>({text}))]).then(()=>undefined).catch(()=>{initialization=undefined;throw Error('Member storage unavailable');});
  await initialization;
 }
 async function query(text:string,params:SqlValue[]=[]){await ready();try{return Rows.parse(await db.query(text,params));}catch{throw Error('Member storage unavailable');}}
 async function transaction(commands:SqlCommand[]){await ready();try{return z.array(Rows).parse(await db.transaction(commands));}catch{throw Error('Member storage unavailable');}}
 async function userById(id:string){const row=(await query('SELECT * FROM db_members WHERE id=$1',[id]))[0];return row?User.parse(row):null;}
 const store:CommunityRepository={
  ...createLoungeStore(query,'db_members'),
  async saveGoogleFlow(stateHash,browserHash,flow,expires){await transaction([{text:'DELETE FROM db_google_flows WHERE expires<=$1',params:[Date.now()]},{text:'INSERT INTO db_google_flows VALUES($1,$2,$3,$4)',params:[stateHash,browserHash,JSON.stringify(GoogleFlowSchema.parse(flow)),expires]}]);},
  async consumeGoogleFlow(stateHash,browserHash,now){const row=(await query('DELETE FROM db_google_flows WHERE state_hash=$1 AND browser_hash=$2 AND expires>$3 RETURNING data',[stateHash,browserHash,now]))[0];return row&&typeof row.data==='string'?GoogleFlowSchema.parse(JSON.parse(row.data)):null;},
  async googleSubject(userId){const row=(await query('SELECT subject FROM db_google_identities WHERE user_id=$1',[userId]))[0];return row?z.object({subject:z.string()}).parse(row).subject:null;},
  async googleUser(subject){const row=(await query('SELECT m.* FROM db_members m JOIN db_google_identities g ON g.user_id=m.id WHERE g.subject=$1',[subject]))[0];return row?User.parse(row):null;},
  async linkGoogle(userId,subject){await query('INSERT INTO db_google_identities VALUES($1,$2) ON CONFLICT DO NOTHING',[subject,userId]);return await store.googleSubject(userId)===subject;},
  async registerGoogle(subject,username,nickname){const id=randomUUID();const result=await transaction([
   {text:'SELECT pg_advisory_xact_lock(hashtextextended($1,0))',params:['google:'+subject]},
   {text:'INSERT INTO db_members SELECT $1,$2,$3,$4,$5 WHERE NOT EXISTS(SELECT 1 FROM db_google_identities WHERE subject=$6)',params:[id,username,nickname,'oauth-only:'+randomUUID(),'oauth-only:'+randomUUID(),subject]},
   {text:'INSERT INTO db_google_identities SELECT $1,id FROM db_members WHERE id=$2 ON CONFLICT DO NOTHING',params:[subject,id]},
   {text:'SELECT m.* FROM db_members m JOIN db_google_identities g ON g.user_id=m.id WHERE g.subject=$1',params:[subject]},
  ]);return User.parse(result.at(-1)?.[0]);},
  async progressFor(userId,versions){
   if(!versions.length)return [];
   return (await query('SELECT version,step_id AS "stepId",method,completed_at AS "completedAt" FROM db_quest_progress WHERE user_id=$1 AND version IN (SELECT jsonb_array_elements_text($2::jsonb))',[userId,JSON.stringify(versions)])).map(row=>Progress.extend({version:z.string()}).parse(row));
  },
  async provisionDemo(username,nickname,password,recovery,records){
   const id=randomUUID();
   const result=await transaction([
    {text:'INSERT INTO db_members VALUES($1,$2,$3,$4,$5) ON CONFLICT(username) DO NOTHING',params:[id,username,nickname,password,recovery]},
    {text:'SELECT id FROM db_members WHERE username=$1 FOR UPDATE',params:[username]},
    {text:`INSERT INTO db_quest_progress SELECT m.id,r.version,r."stepId",'manual',r."completedAt" FROM db_members m CROSS JOIN jsonb_to_recordset($3::jsonb) AS r(version text,"stepId" text,"completedAt" text) WHERE m.username=$1 AND m.password=$2 ON CONFLICT(user_id,version,step_id) DO NOTHING`,params:[username,password,JSON.stringify(records)]},
    {text:'SELECT * FROM db_members WHERE username=$1 AND password=$2',params:[username,password]},
   ]);
   const row=result.at(-1)?.[0];if(!row)throw Error('owner-account-conflict');return User.parse(row);
  },
  ready,close:()=>undefined,
  async user(username){const row=(await query('SELECT * FROM db_members WHERE username=$1',[username]))[0];return row?User.parse(row):null;},
  userById,
  async register(username,nickname,password,recovery){const id=randomUUID();const row=(await query('INSERT INTO db_members VALUES($1,$2,$3,$4,$5) ON CONFLICT(username) DO NOTHING RETURNING *',[id,username,nickname,password,recovery]))[0];if(!row)throw Error('username-unavailable');return User.parse(row);},
  async newSession(hash,userId,now,expectedPassword){
   const result=await transaction([
    {text:'SELECT id FROM db_members WHERE id=$1 FOR UPDATE',params:[userId]},
    {text:'DELETE FROM db_member_sessions WHERE expires<=$1',params:[now]},
    {text:'DELETE FROM db_member_sessions WHERE user_id=$1 AND hash NOT IN (SELECT hash FROM db_member_sessions WHERE user_id=$1 ORDER BY expires DESC,hash LIMIT 4)',params:[userId]},
    {text:'INSERT INTO db_member_sessions SELECT $1,id,$3 FROM db_members WHERE id=$2 AND ($4::text IS NULL OR password=$4) RETURNING hash',params:[hash,userId,now+7*86400000,expectedPassword??null]},
   ]);return Boolean(result.at(-1)?.length);
  },
  async session(hash,now){const row=(await query('SELECT m.* FROM db_members m JOIN db_member_sessions s ON s.user_id=m.id WHERE s.hash=$1 AND s.expires>$2',[hash,now]))[0];return row?User.parse(row):null;},
  async logout(hash){await query('DELETE FROM db_member_sessions WHERE hash=$1',[hash]);},
  async changePassword(id,password,recovery,expectedRecovery){const rows=await query(`WITH changed AS (UPDATE db_members SET password=$2,recovery=$3 WHERE id=$1 AND recovery=$4 RETURNING id), revoked AS (DELETE FROM db_member_sessions WHERE user_id IN (SELECT id FROM changed)) SELECT id FROM changed`,[id,password,recovery,expectedRecovery]);return rows.length===1;},
  async deleteAccount(id){await query('DELETE FROM db_members WHERE id=$1',[id]);},
  async takeLimit(key,maximum,windowMs,now){const results=await transaction([
   {text:'DELETE FROM db_community_limits WHERE started<=$1',params:[now-3600000]},
   {text:`INSERT INTO db_community_limits SELECT $1,1,$2 WHERE EXISTS(SELECT 1 FROM db_community_limits WHERE key=$1) OR (SELECT COUNT(*) FROM db_community_limits)<10000 ON CONFLICT(key) DO UPDATE SET count=CASE WHEN db_community_limits.started<=$3 THEN 1 ELSE db_community_limits.count+1 END,started=CASE WHEN db_community_limits.started<=$3 THEN $2 ELSE db_community_limits.started END WHERE db_community_limits.started<=$3 OR db_community_limits.count<$4 RETURNING key`,params:[key,now,now-windowMs,maximum]},
  ]);return Boolean(results.at(-1)?.length);},
  async progress(userId,version){return (await query('SELECT step_id AS "stepId",method,completed_at AS "completedAt" FROM db_quest_progress WHERE user_id=$1 AND version=$2 ORDER BY completed_at',[userId,version])).map(row=>Progress.parse(row));},
  async complete(userId,version,stepId,method,now){await query(`INSERT INTO db_quest_progress VALUES($1,$2,$3,$4,$5) ON CONFLICT(user_id,version,step_id) DO UPDATE SET method=CASE WHEN excluded.method='location' THEN 'location' ELSE db_quest_progress.method END`,[userId,version,stepId,method,now]);},
  async posts(target,viewer,page){const filter=` WHERE p.target=$1 AND (p.status='published' OR p.author_id=$2)`;const result=await transaction([{text:'SELECT COUNT(*)::integer AS n FROM db_community_posts p'+filter,params:[target,viewer]},{text:posts+filter+' ORDER BY p.created_at DESC,p.id LIMIT 12 OFFSET $3',params:[target,viewer,(page-1)*12]}]);return{items:(result[1]??[]).map(row=>CommunityPostSchema.parse(row)),total:z.object({n:z.number()}).parse(result[0]?.[0]).n,page};},
  async post(id){const row=(await query(posts+' WHERE p.id=$1',[id]))[0];return row?CommunityPostSchema.parse(row):null;},
  async savePost(input:Omit<CommunityPost,'nickname'|'status'>){await query(`INSERT INTO db_community_posts VALUES($1,$2,$3,$4,$5,$6,$7,'pending',$8,$9) ON CONFLICT(id) DO UPDATE SET kind=excluded.kind,locale=excluded.locale,visited_on=excluded.visited_on,text=excluded.text,status='pending',updated_at=excluded.updated_at`,[input.id,input.authorId,input.target,input.kind,input.locale,input.visitedOn,input.text,input.createdAt,input.updatedAt]);},
  async deletePost(id){await query('DELETE FROM db_community_posts WHERE id=$1',[id]);},
  async report(postId,userId,reason,now){await query('INSERT INTO db_community_reports VALUES($1,$2,$3,$4,$5) ON CONFLICT(post_id,user_id) DO NOTHING',[randomUUID(),postId,userId,reason,now]);},
  async queue(){const result=await transaction([{text:posts+` WHERE p.status IN ('pending','hidden') OR p.id IN (SELECT post_id FROM db_community_reports) ORDER BY p.updated_at DESC LIMIT 100`},{text:'SELECT id,post_id AS "postId",reason,created_at AS "createdAt" FROM db_community_reports ORDER BY created_at DESC LIMIT 100'}]);return{items:(result[0]??[]).map(row=>CommunityPostSchema.parse(row)),reports:z.array(z.object({id:z.string(),postId:z.string(),reason:z.string(),createdAt:z.string()})).parse(result[1]??[])};},
  async moderate(id,status){await transaction([{text:'UPDATE db_community_posts SET status=$2,updated_at=$3 WHERE id=$1',params:[id,status,new Date().toISOString()]},{text:'DELETE FROM db_community_reports WHERE post_id=$1',params:[id]}]);},
 };
 return store;
}
