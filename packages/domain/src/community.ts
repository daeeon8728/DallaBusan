import { z } from 'zod';
import { LocaleSchema } from './schemas.js';

export const MemberSchema = z.strictObject({ id: z.string().uuid(), username: z.string(), nickname: z.string(), demo: z.literal(true).optional(),passwordAvailable:z.boolean().optional() });
export const MemberSessionSchema = z.strictObject({ enabled: z.boolean(), user: MemberSchema.nullable(), csrf: z.string().nullable() });
export const MemberAuthSchema = MemberSessionSchema.extend({ recoveryCode: z.string().optional() });
export const GoogleAuthStatusSchema=z.strictObject({enabled:z.boolean(),loginUrl:z.string().url().nullable(),linked:z.boolean(),passwordAvailable:z.boolean()});
export const CompletedCoursesSchema=z.strictObject({items:z.array(z.strictObject({id:z.string(),title:z.string(),completedAt:z.string(),method:z.enum(['manual','location'])})),total:z.number().int().nonnegative()});
export const CourseQuestResponseSchema=z.strictObject({
 courseId:z.string(),title:z.string(),version:z.string().regex(/^[a-f0-9]{64}$/),
 steps:z.array(z.strictObject({id:z.string(),name:z.string()})).min(1),
 progress:z.array(z.strictObject({stepId:z.string(),method:z.enum(['manual','location']),completedAt:z.string()})),
 badge:z.strictObject({name:z.string(),method:z.enum(['manual','location']),earnedAt:z.string()}).nullable(),
});
export const CommunityTargetSchema = z.string().regex(/^(?:quest:choryang|course:(?:(?:fa|da|fo|cu|fr)\d{2}|edit-\d{3}|managed-[a-f0-9-]{36}))$/);
export const CommunityPostInputSchema = z.strictObject({
  target: CommunityTargetSchema, kind: z.enum(['review', 'tip']), locale: LocaleSchema,
  visitedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), text: z.string().trim().min(10).max(1500),
});
export const CommunityPostSchema = CommunityPostInputSchema.extend({
  id: z.string().uuid(), authorId: z.string().uuid(), nickname: z.string(),
  status: z.enum(['pending', 'published', 'hidden']), createdAt: z.string(), updatedAt: z.string(),
});
export type CommunityPost = z.infer<typeof CommunityPostSchema>;
export const CommunityPostsSchema = z.strictObject({ items: z.array(CommunityPostSchema), total: z.number().int(), page: z.number().int() });
const Coordinates = z.strictObject({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });
export const QuestStepSchema = z.strictObject({
  id: z.string(), name: z.string(), address: z.string(), question: z.string(),
  choices: z.array(z.strictObject({ id: z.string(), text: z.string() })).min(2),
  coordinates: Coordinates, sourceUrl: z.string().url(),
});
export const QuestSchema = z.strictObject({
  id: z.literal('choryang'), version: z.string(), title: z.string(), intro: z.string(), notice: z.string(),
  badgeName: z.string(), sourceReviewedOn: z.string(), fieldValidation: z.literal('not-performed'),
  steps: z.array(QuestStepSchema).length(3), foodId: z.string().nullable(), foodNote: z.string(),
});
export type Quest = z.infer<typeof QuestSchema>;
export const QuestResponseSchema = z.strictObject({ quest: QuestSchema });
export const QuestProgressSchema = z.strictObject({
  steps: z.array(z.strictObject({ stepId: z.string(), method: z.enum(['location', 'manual']), completedAt: z.string(), story: z.string() })),
  badge: z.strictObject({ name: z.string(), method: z.enum(['location', 'manual']), earnedAt: z.string() }).nullable(),
});
export const QuestCheckinSchema = z.strictObject({
  stepId: z.string().max(40), answer: z.string().max(40), method: z.enum(['location', 'manual']),
  position: Coordinates.extend({ accuracy: z.number().nonnegative().max(100000), capturedAt: z.number().finite() }).optional(),
});
export const ModerationQueueSchema = z.strictObject({
  items: z.array(CommunityPostSchema),
  reports: z.array(z.strictObject({ id: z.string(), postId: z.string(), reason: z.string(), createdAt: z.string() })),
});
