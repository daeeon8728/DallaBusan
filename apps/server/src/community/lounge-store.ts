import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {LoungeInputSchema,LoungeCommentInputSchema,type LoungeInput} from '@trip-fit/domain';
type Value=string|number|null;
export type LoungeQuery=(sql:string,params:Value[])=>Promise<Array<Record<string,unknown>>>;
export const loungeTables=(members:'members'|'db_members')=>[
 `CREATE TABLE IF NOT EXISTS db_lounge_routes(id TEXT PRIMARY KEY,author_id TEXT NOT NULL REFERENCES ${members}(id) ON DELETE CASCADE,title TEXT NOT NULL,text TEXT NOT NULL,locale TEXT NOT NULL,refs TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN ('published','hidden')),created_at TEXT NOT NULL)`,
 `CREATE TABLE IF NOT EXISTS db_lounge_comments(id TEXT PRIMARY KEY,route_id TEXT NOT NULL REFERENCES db_lounge_routes(id) ON DELETE CASCADE,author_id TEXT NOT NULL REFERENCES ${members}(id) ON DELETE CASCADE,text TEXT NOT NULL,locale TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN ('published','hidden')),created_at TEXT NOT NULL)`,
 `CREATE TABLE IF NOT EXISTS db_lounge_likes(route_id TEXT NOT NULL REFERENCES db_lounge_routes(id) ON DELETE CASCADE,user_id TEXT NOT NULL REFERENCES ${members}(id) ON DELETE CASCADE,week TEXT NOT NULL,PRIMARY KEY(route_id,user_id,week))`,
 `CREATE TABLE IF NOT EXISTS db_lounge_route_reports(target_id TEXT NOT NULL REFERENCES db_lounge_routes(id) ON DELETE CASCADE,user_id TEXT NOT NULL REFERENCES ${members}(id) ON DELETE CASCADE,reason TEXT NOT NULL,PRIMARY KEY(target_id,user_id))`,
 `CREATE TABLE IF NOT EXISTS db_lounge_comment_reports(target_id TEXT NOT NULL REFERENCES db_lounge_comments(id) ON DELETE CASCADE,user_id TEXT NOT NULL REFERENCES ${members}(id) ON DELETE CASCADE,reason TEXT NOT NULL,PRIMARY KEY(target_id,user_id))`,
 `CREATE INDEX IF NOT EXISTS db_lounge_order ON db_lounge_routes(status,created_at,id)`,
 `CREATE INDEX IF NOT EXISTS db_lounge_week ON db_lounge_likes(week,route_id)`,
 `CREATE INDEX IF NOT EXISTS db_lounge_replies ON db_lounge_comments(route_id,status,created_at)`,
];
const Route=LoungeInputSchema.extend({id:z.string(),authorId:z.string(),nickname:z.string(),status:z.enum(['published','hidden']),createdAt:z.string(),likes:z.coerce.number().int(),liked:z.coerce.number().int(),commentCount:z.coerce.number().int()});
const Comment=LoungeCommentInputSchema.extend({id:z.string(),authorId:z.string(),nickname:z.string(),routeId:z.string(),status:z.enum(['published','hidden']),createdAt:z.string()});
export function createLoungeStore(query:LoungeQuery,members:'members'|'db_members'){
 const select=`SELECT r.id,r.author_id AS "authorId",r.title,r.text,r.locale,r.refs,r.status,r.created_at AS "createdAt",m.nickname,(SELECT COUNT(*) FROM db_lounge_likes l WHERE l.route_id=r.id AND l.week=$1) AS likes,(SELECT COUNT(*) FROM db_lounge_likes l WHERE l.route_id=r.id AND l.week=$1 AND l.user_id=$2) AS liked,(SELECT COUNT(*) FROM db_lounge_comments c WHERE c.route_id=r.id AND c.status='published') AS "commentCount" FROM db_lounge_routes r JOIN ${members} m ON m.id=r.author_id`;
 const comments=`SELECT c.id,c.author_id AS "authorId",c.route_id AS "routeId",c.text,c.locale,c.status,c.created_at AS "createdAt",m.nickname FROM db_lounge_comments c JOIN ${members} m ON m.id=c.author_id`;
 const parse=(row:Record<string,unknown>)=>Route.parse({...row,refs:typeof row.refs==='string'?JSON.parse(row.refs):null});
 return {
  async loungeCreate(authorId:string,input:LoungeInput,now:string){const id=randomUUID();await query(`INSERT INTO db_lounge_routes VALUES($1,$2,$3,$4,$5,$6,'published',$7) RETURNING id`,[id,authorId,input.title,input.text,input.locale,JSON.stringify(input.refs),now]);return id;},
  async loungeGet(id:string,viewer:string,week:string){const row=(await query(select+' WHERE r.id=$3 AND (r.status=\'published\' OR r.author_id=$2)',[week,viewer,id]))[0];return row?parse(row):null;},
  async loungeList(viewer:string,week:string,page:number,sort:'new'|'popular',mine:boolean){return (await query(select+` WHERE ${mine?'r.author_id=$2':"r.status='published'"} ORDER BY ${sort==='popular'?"likes DESC,":''}r.created_at DESC,r.id LIMIT 13 OFFSET $3`,[week,viewer,(page-1)*12])).map(parse);},
  async loungeLike(id:string,userId:string,week:string,liked:boolean){if(liked)await query(`INSERT INTO db_lounge_likes SELECT id,$2,$3 FROM db_lounge_routes WHERE id=$1 AND status='published' AND author_id<>$2 ON CONFLICT DO NOTHING RETURNING route_id`,[id,userId,week]);else await query('DELETE FROM db_lounge_likes WHERE route_id=$1 AND user_id=$2 AND week=$3 RETURNING route_id',[id,userId,week]);},
  async loungeDelete(id:string,userId:string){return (await query('DELETE FROM db_lounge_routes WHERE id=$1 AND author_id=$2 RETURNING id',[id,userId])).length===1;},
  async loungeComments(id:string,viewer:string,page:number){return (await query(comments+` WHERE c.route_id=$1 AND (c.status='published' OR c.author_id=$2) ORDER BY c.created_at,c.id LIMIT 21 OFFSET $3`,[id,viewer,(page-1)*20])).map(row=>Comment.parse(row));},
  async loungeComment(id:string){const row=(await query(comments+' WHERE c.id=$1',[id]))[0];return row?Comment.parse(row):null;},
  async loungeAddComment(routeId:string,userId:string,input:z.infer<typeof LoungeCommentInputSchema>,now:string){const id=randomUUID();const rows=await query(`INSERT INTO db_lounge_comments SELECT $1,id,$3,$4,$5,'published',$6 FROM db_lounge_routes WHERE id=$2 AND status='published' RETURNING id`,[id,routeId,userId,input.text,input.locale,now]);return rows.length?id:null;},
  async loungeDeleteComment(id:string,userId:string){return (await query('DELETE FROM db_lounge_comments WHERE id=$1 AND author_id=$2 RETURNING id',[id,userId])).length===1;},
  async loungeReport(kind:'route'|'comment',id:string,userId:string,reason:string){
   const table=kind==='route'?'db_lounge_routes':'db_lounge_comments',reports=kind==='route'?'db_lounge_route_reports':'db_lounge_comment_reports';
   const added=await query(`INSERT INTO ${reports} SELECT id,$2,$3 FROM ${table} WHERE id=$1 AND status='published' AND author_id<>$2 ON CONFLICT DO NOTHING RETURNING target_id`,[id,userId,reason]);
   if(added.length)await query(`UPDATE ${table} SET status='hidden' WHERE id=$1 AND (SELECT COUNT(*) FROM ${reports} WHERE target_id=$1)>=3 RETURNING id`,[id]);
  },
  async loungeQueue(){
   const result=[];
   for(const kind of ['route','comment']as const){
    const table=kind==='route'?'db_lounge_routes':'db_lounge_comments',reports=kind==='route'?'db_lounge_route_reports':'db_lounge_comment_reports';
    const rows=await query(`SELECT r.id,${kind==='route'?'r.title':"''"} AS title,r.text,r.status,m.nickname,(SELECT COUNT(*) FROM ${reports} x WHERE x.target_id=r.id) AS reports FROM ${table} r JOIN ${members} m ON m.id=r.author_id WHERE r.status='hidden' OR EXISTS(SELECT 1 FROM ${reports} x WHERE x.target_id=r.id) ORDER BY r.created_at DESC LIMIT 100`,[]);
    const ids=rows.map(row=>z.object({id:z.string()}).parse(row).id);
    const flags=ids.length?await query(`SELECT target_id AS id,reason FROM ${reports} WHERE target_id IN (${ids.map((_,i)=>'$'+(i+1)).join(',')})`,ids):[];
    for(const row of rows)result.push(z.object({id:z.string(),title:z.string(),text:z.string(),status:z.string(),nickname:z.string(),reports:z.coerce.number().int(),reasons:z.array(z.string()),kind:z.enum(['route','comment'])}).parse({...row,kind,reasons:flags.filter(flag=>flag.id===row.id).map(flag=>z.object({reason:z.string()}).parse(flag).reason)}));
   }
   return {items:result};
  },
  async loungeModerate(kind:'route'|'comment',id:string,status:'published'|'hidden'){const table=kind==='route'?'db_lounge_routes':'db_lounge_comments';return (await query(`UPDATE ${table} SET status=$2 WHERE id=$1 RETURNING id`,[id,status])).length===1;},
 };
}
