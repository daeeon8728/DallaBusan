import {z} from 'zod';
import {LocaleSchema} from './schemas.js';
export const StartSearchQuerySchema=z.strictObject({q:z.string().trim().min(2).max(160),locale:LocaleSchema});
export const StartSearchResultSchema=z.strictObject({
 id:z.string(),name:z.string(),address:z.string(),
 kind:z.enum(['place','address','street']),
 coordinates:z.strictObject({lat:z.number().min(34.8).max(35.5),lng:z.number().min(128.7).max(129.4)})
});
export const StartSearchResponseSchema=z.strictObject({results:z.array(StartSearchResultSchema).max(5)});
export type StartSearchResult=z.infer<typeof StartSearchResultSchema>;
