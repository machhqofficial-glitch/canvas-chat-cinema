import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
export const workspaceData=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
 const db=context.supabase;
 const [account,profile,role,chats,jobs,settings]=await Promise.all([db.from('accounts').select('*').eq('user_id',context.userId).single(),db.from('profiles').select('*').eq('id',context.userId).single(),db.rpc('has_role',{_user_id:context.userId,_role:'admin'}),db.from('conversations').select('*').order('created_at',{ascending:false}).limit(50),db.from('generation_jobs').select('*').eq('user_id',context.userId).order('created_at',{ascending:false}).limit(30),db.from('model_settings').select('*')]);
 if(account.error) throw new Error('Your account could not be loaded. Please sign in again.');
 return {account:account.data,profile:profile.data,isAdmin:role.data===true,chats:chats.data??[],jobs:jobs.data??[],settings:settings.data??[]};
});
export const galleryData=createServerFn({method:'GET'}).handler(async()=>{
 const {supabasePublic}=await import('@/integrations/supabase/client.server');
 const {data,error}=await supabasePublic.from('publications').select('id,title,kind,created_at').eq('status','approved').order('created_at',{ascending:false}).limit(48);
 if(error) throw new Error('The showcase is temporarily unavailable.');
 return data??[];
});
export const adminData=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
 const {data:role}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});
 if(!role) throw new Error('Admin access required.');
 const {supabaseAdmin:db}=await import('@/integrations/supabase/client.server');
 const [users,free,plus,pro,jobs,accounts,queue,settings,ledger,jobList,worker]=await Promise.all([db.from('accounts').select('*',{count:'exact',head:true}),db.from('accounts').select('*',{count:'exact',head:true}).eq('plan','Free'),db.from('accounts').select('*',{count:'exact',head:true}).eq('plan','Plus'),db.from('accounts').select('*',{count:'exact',head:true}).eq('plan','Pro'),db.from('generation_jobs').select('*',{count:'exact',head:true}),db.from('accounts').select('*,profiles(display_name)').order('created_at',{ascending:false}).limit(100),db.from('publications').select('*').eq('status','pending').order('created_at').limit(100),db.from('model_settings').select('*'),db.from('credit_ledger').select('*').order('created_at',{ascending:false}).limit(30),db.from('generation_jobs').select('id,user_id,kind,status,prompt,created_at,error').order('created_at',{ascending:false}).limit(50),db.from('worker_settings').select('*').eq('id','video').single()]);
 if(accounts.error||queue.error) throw new Error('Could not load administration.');
 return {users:users.count??0,plans:{Free:free.count??0,Plus:plus.count??0,Pro:pro.count??0},jobs:jobs.count??0,accounts:accounts.data??[],queue:queue.data??[],settings:settings.data??[],ledger:ledger.data??[],jobList:jobList.data??[],worker:worker.data};
});

export const publicationData=createServerFn({method:'GET'}).inputValidator((d)=>z.object({id:z.string()}).parse(d)).handler(async({data})=>{
 if(!z.uuid().safeParse(data.id).success)return null;
 const {supabasePublic}=await import('@/integrations/supabase/client.server');
 const {data:item,error}=await supabasePublic.from('publications').select('id,title,kind,created_at').eq('id',data.id).eq('status','approved').maybeSingle();
 if(error)throw new Error('This creation is temporarily unavailable.');return item;
});
