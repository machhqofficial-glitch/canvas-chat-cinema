import { z } from 'zod';
export const actionSchema = z.discriminatedUnion('action', [
 z.object({action:z.literal('generate'),id:z.uuid(),kind:z.enum(['chat','rewrite','image','video']),prompt:z.string().trim().min(1).max(12000),conversationId:z.uuid().optional(),attachments:z.array(z.string().max(300)).max(4).default([]),ratio:z.enum(['1:1','16:9','9:16']).default('16:9')}),
 z.object({action:z.literal('poll'),id:z.uuid()}),
 z.object({action:z.literal('publish'),id:z.uuid(),title:z.string().trim().min(1).max(100)}),
 z.object({action:z.literal('admin'),operation:z.enum(['status','model','moderate','credits','worker']),id:z.string().min(1).max(100),value:z.string().max(200),reason:z.string().max(200).default('Admin adjustment')}),
]);
export const paidPlans={Plus:{price:10,credits:500},Pro:{price:30,credits:2000}} as const;
export const dailyLimit=(plan:string)=>plan==='Pro'?200:plan==='Plus'?75:20;
export const mayGenerate=(status:string,credits:number,cost:number,used:number,plan:string)=>status==='active'&&credits>=cost&&used<dailyLimit(plan);
export const meta=(title:string)=>({meta:[{title:`${title} · NovaStudio`},{name:'description',content:'One workspace. Infinite possibilities. Chat, create images and bring your ideas to life with NovaStudio.'},{property:'og:title',content:`${title} · NovaStudio`},{property:'og:description',content:'Your multimodal creative workspace.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]});
