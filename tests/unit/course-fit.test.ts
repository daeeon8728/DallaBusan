import {describe,it,expect} from 'vitest';
import {fitChoices,fitPath,fitsVisit} from '../../apps/web/src/discovery/fit.js';
describe('explicit course choices',()=>{
 it('uses visit time only and preserves the three-hour boundary',()=>{expect(fitsVisit({steps:[{stayMinutes:100},{stayMinutes:80}]},'short')).toBe(true);expect(fitsVisit({steps:[{stayMinutes:181}]},'short')).toBe(false);expect(fitsVisit({steps:[{stayMinutes:180}]},'long')).toBe(false);expect(fitsVisit({steps:[{stayMinutes:181}]},'long')).toBe(true);});
 it('rejects unknown criteria and shares only supported choices in the route',()=>{expect(fitChoices('?category=fake&mode=teleport&visit=tomorrow')).toEqual({category:'',mode:'',visit:''});const choices={category:'food',mode:'walking',visit:'short'} as const;expect(fitChoices(fitPath(choices).split('?')[1]??'')).toEqual(choices);expect(fitPath({category:'',mode:'',visit:''})).toBe('/courses');});
});
