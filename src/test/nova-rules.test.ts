import { describe, expect, it } from 'vitest';
import { actionSchema, dailyLimit, mayGenerate, paidPlans } from '@/lib/nova';
describe('NovaStudio credit and access rules',()=>{
 it('uses the confirmed monthly prices and credits',()=>{expect(paidPlans.Plus).toEqual({price:10,credits:500});expect(paidPlans.Pro).toEqual({price:30,credits:2000});});
 it('gives each plan its configured daily limit',()=>{expect(dailyLimit('Free')).toBe(20);expect(dailyLimit('Plus')).toBe(75);expect(dailyLimit('Pro')).toBe(200);});
 it('requires sufficient credits for generation',()=>{expect(mayGenerate('active',9,10,0,'Free')).toBe(false);expect(mayGenerate('active',10,10,0,'Free')).toBe(true);});
 it('blocks suspended and banned users',()=>{expect(mayGenerate('suspended',100,1,0,'Free')).toBe(false);expect(mayGenerate('banned',100,1,0,'Free')).toBe(false);});
 it('blocks generation once the daily cap is reached',()=>{expect(mayGenerate('active',100,1,20,'Free')).toBe(false);expect(mayGenerate('active',100,1,19,'Free')).toBe(true);});
 it('rejects invalid prompts and unsupported models before inference',()=>{expect(actionSchema.safeParse({action:'generate',id:'bad',kind:'other',prompt:''}).success).toBe(false);});
 it('requires explicit publication of a completed creation',()=>{expect(actionSchema.safeParse({action:'publish',id:'00000000-0000-4000-8000-000000000001',title:''}).success).toBe(false);expect(actionSchema.safeParse({action:'publish',id:'00000000-0000-4000-8000-000000000001',title:'My creation'}).success).toBe(true);});
});
