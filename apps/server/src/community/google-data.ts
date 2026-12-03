import {z} from 'zod';
import {LocaleSchema} from '@trip-fit/domain';

// Temporary server-side transaction. Never return verifier/session hashes to the browser.
export const GoogleFlowSchema=z.strictObject({
 verifier:z.string().regex(/^[a-f0-9]{64}$/),nonce:z.string().regex(/^[a-f0-9]{64}$/),
 locale:LocaleSchema,returnTo:z.string().max(90),mode:z.enum(['login','link','delete']),
 memberId:z.string().uuid().nullable(),sessionHash:z.string().nullable(),
});
export type GoogleFlow= z.infer<typeof GoogleFlowSchema>;
