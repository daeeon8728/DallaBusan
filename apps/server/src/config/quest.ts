import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { QuestSchema, type Locale } from '@trip-fit/domain';
const Text = z.strictObject({ ko: z.string(), en: z.string(), ja: z.string(), 'zh-CN': z.string(), 'zh-TW': z.string() });
const Source = z.object({
  id: z.literal('choryang'), version: z.string(), sourceReviewedOn: z.string(), fieldValidation: z.literal('not-performed'),
  title: Text, intro: Text, notice: Text, badgeName: Text, foodId: z.string(), foodSourceHash: z.string().regex(/^[a-f0-9]{64}$/), foodNote: Text,
  steps: z.array(z.object({ id: z.string(), names: Text, address: z.string(), questions: Text,
    coordinates: z.object({ lat: z.number(), lng: z.number() }), sourceUrl: z.string().url(), coordinateSourceUrl: z.string().url(),
    choices: z.array(z.object({ id: z.string(), texts: Text })), answer: z.string(), stories: Text,
  })).length(3),
});
export function loadQuest() {
  const source=Source.parse(JSON.parse(readFileSync(new URL('../../../../config/catalog/choryang-quest.json', import.meta.url), 'utf8')));
  const food=z.object({languages:z.array(z.object({locale:z.string(),records:z.array(z.object({id:z.string()}).passthrough())}))}).parse(JSON.parse(readFileSync(new URL('../../../../config/catalog/food.json',import.meta.url),'utf8')));
  const row=food.languages.find(g=>g.locale==='ko')?.records.find(r=>r.id===source.foodId);
  return {...source,foodMatches:Boolean(row&&createHash('sha256').update(JSON.stringify(row)).digest('hex')===source.foodSourceHash)};
}
export type QuestSource = ReturnType<typeof loadQuest>;
export function publicQuest(source: QuestSource, locale: Locale, foodAvailable = true) {
  return QuestSchema.parse({ id:source.id, version:source.version, sourceReviewedOn:source.sourceReviewedOn, fieldValidation:source.fieldValidation, foodId:source.foodMatches&&foodAvailable?source.foodId:null, title: source.title[locale], intro: source.intro[locale], notice: source.notice[locale], badgeName: source.badgeName[locale], foodNote: source.foodNote[locale],
    steps: source.steps.map(s => ({ id: s.id, name: s.names[locale], address: s.address, question: s.questions[locale], choices: s.choices.map(c => ({ id: c.id, text: c.texts[locale] })), coordinates: s.coordinates, sourceUrl: s.sourceUrl })),
  });
}
