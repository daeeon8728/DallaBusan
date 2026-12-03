import {z} from 'zod';
import {LocaleSchema} from './schemas.js';
import {BuilderRefsSchema,BuilderPlaceSchema} from './course-builder.js';
export const LoungeInputSchema=z.strictObject({title:z.string().trim().min(3).max(80),text:z.string().trim().min(10).max(2000),locale:LocaleSchema,refs:BuilderRefsSchema.refine(refs=>refs.length>=2,'Choose at least two stops')});
export const LoungeCommentInputSchema=z.strictObject({text:z.string().trim().min(2).max(1000),locale:LocaleSchema});
export const LoungeCommentSchema=LoungeCommentInputSchema.extend({id:z.string().uuid(),nickname:z.string(),own:z.boolean(),status:z.enum(['published','hidden']),createdAt:z.string().datetime()});
export const LoungeRouteSchema=LoungeInputSchema.extend({id:z.string().uuid(),nickname:z.string(),own:z.boolean(),status:z.enum(['published','hidden']),createdAt:z.string().datetime(),likes:z.number().int().nonnegative(),liked:z.boolean(),commentCount:z.number().int().nonnegative(),places:z.array(BuilderPlaceSchema),available:z.boolean()});
export const LoungeListSchema=z.strictObject({items:z.array(LoungeRouteSchema),featured:LoungeRouteSchema.nullable(),page:z.number().int(),hasMore:z.boolean(),week:z.string().regex(/^\d{4}-\d{2}-\d{2}$/)});
export const LoungeDetailSchema=z.strictObject({route:LoungeRouteSchema,week:z.string()});
export const LoungeCommentsSchema=z.strictObject({items:z.array(LoungeCommentSchema),page:z.number().int(),hasMore:z.boolean()});
export type LoungeInput=z.infer<typeof LoungeInputSchema>;
export type LoungeRoute=z.infer<typeof LoungeRouteSchema>;
export const LoungeModerationSchema=z.strictObject({items:z.array(z.strictObject({kind:z.enum(['route','comment']),id:z.string(),nickname:z.string(),title:z.string(),text:z.string(),status:z.string(),reports:z.number().int(),reasons:z.array(z.string())}))});
export function loungeWeek(now:number){const local=new Date(now+9*3600000);local.setUTCHours(0,0,0,0);local.setUTCDate(local.getUTCDate()-(local.getUTCDay()+6)%7);return local.toISOString().slice(0,10);}
