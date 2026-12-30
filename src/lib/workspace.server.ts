import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { supabaseAdmin as admin } from '@/integrations/supabase/client.server';
import { streamResponse, generateImage, generateVideo, getVideo, downloadVideo, GatewayError } from '@lovable.dev/ai-gateway';
import { actionSchema } from './nova';
import { z } from 'zod';
const checked=<T>(result:{data:T;error:{message:string}|null})=>{if(result.error)throw new Error(result.error.message);if(result.data===null)throw new Error("The requested record was not found.");return result.data as NonNullable<T>;};
export async function authenticated(request:Request){
 const authorization=request.headers.get('Authorization');
 if(!authorization?.startsWith('Bearer '))throw new Error('Sign in to use NovaStudio.');
 const db=createClient<Database>(process.env['SUPABASE_URL']!,process.env['SUPABASE_PUBLISHABLE_KEY']!,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data,error}=await db.auth.getUser(authorization.slice(7));
 if(error||!data.user)throw new Error('Please sign in again.');
 const account=checked(await db.from('accounts').select('status').eq('user_id',data.user.id).single());
 if(account.status!=='active')throw new Error('Your account is suspended or banned.');
 return {db,user:data.user};
}
const safeError=(e:unknown)=>e instanceof GatewayError?'The AI service could not complete this request. Check your job before trying again.':e instanceof Error?e.message:'Something went wrong. Please try again.';
async function saveAsset(userId:string,id:string,blob:Blob|ReadableStream<Uint8Array>,ext:string){
 const path=`${userId}/generated/${id}.${ext}`;
 checked(await admin.storage.from('nova-private').upload(path,blob,{contentType:ext==='mp4'?'video/mp4':'image/png',upsert:true}));return path;
}
export async function workspaceRequest(request:Request){
 try{
 const {db,user}=await authenticated(request);const data=actionSchema.parse(await request.json());
 if(data.action==='admin'){
  if(!checked(await db.rpc('has_role',{_user_id:user.id,_role:'admin'})))return Response.json({error:'Admin access required'},{status:403});
  if(data.operation==='credits'){const {error}=await db.rpc('admin_adjust',{_user:data.id,_amount:z.coerce.number().int().min(-100000).max(100000).parse(data.value),_reason:data.reason});if(error)throw new Error(error.message);}
  if(data.operation==='worker')checked(await admin.from('worker_settings').update({paused:false,pause_reason:null}).eq('id','video').select('id'));
  if(data.operation==='status')checked(await admin.from('accounts').update({status:z.enum(['active','suspended','banned']).parse(data.value)}).eq('user_id',z.uuid().parse(data.id)).select('user_id'));
  if(data.operation==='model')checked(await admin.from('model_settings').update({enabled:z.enum(['true','false']).parse(data.value)==='true'}).eq('kind',z.enum(['chat','rewrite','image','video']).parse(data.id)).select('kind'));
  if(data.operation==='moderate')checked(await admin.from('publications').update({status:z.enum(['approved','rejected']).parse(data.value)}).eq('id',z.uuid().parse(data.id)).eq('status','pending').select('id'));
  return Response.json({ok:true});
 }
 if(data.action==='publish'){
  const job=checked(await db.from('generation_jobs').select('*').eq('id',data.id).eq('user_id',user.id).single());
  if(job.status!=='completed'||!job.asset_path)throw new Error('Only completed images and videos can be published.');
  const publication=checked(await admin.from('publications').upsert({job_id:job.id,user_id:user.id,title:data.title,kind:job.kind,asset_path:job.asset_path,status:'pending'},{onConflict:'job_id'}).select('id').single());
  return Response.json({publicationId:publication.id,message:'Submitted for moderation. Your link will be public after approval.'});
 }
 if(data.action==='poll'){
  let job=checked(await db.from('generation_jobs').select('*').eq('id',data.id).eq('user_id',user.id).single());
  if(job.kind==='video'&&job.status==='processing'&&job.provider_id){await completeVideo(job);job=checked(await db.from('generation_jobs').select('*').eq('id',data.id).single());}
  return Response.json({job});
 }
 // Ownership validation precedes any charge or provider call.
 if(data.conversationId)checked(await db.from('conversations').select('id').eq('id',data.conversationId).eq('user_id',user.id).single());
 for(const path of data.attachments){if(!path.startsWith(`${user.id}/attachments/`)||path.includes('..'))throw new Error('Invalid attachment.');}
 if(data.kind==='video'){const worker=checked(await admin.from('worker_settings').select('paused').eq('id','video').single());if(worker.paused)throw new Error('Video creation is paused. Please try again after an administrator restores access.');}
 const reserved=checked(await db.rpc('reserve_generation',{_id:data.id,_kind:data.kind,_prompt:data.prompt}));
 // Duplicate IDs are read-only: never submit an inference twice.
 if(reserved.status!=='starting')return Response.json({job:reserved});
 if(reserved.kind!==data.kind||reserved.prompt!==data.prompt)throw new Error('Request ID is already in use.');
 const claim=checked(await admin.from('generation_jobs').update({status:'processing'}).eq('id',data.id).eq('status','starting').select('id'));
 if(!claim.length)return Response.json({job:reserved});
 const encoder=new TextEncoder();
 return new Response(new ReadableStream({async start(controller){
  const emit=(event:Record<string,unknown>)=>{try{controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));}catch{ /* Keep generation running and persist after disconnect. */ }};
  emit({type:'started',id:data.id});
  try{
   if(data.kind==='video'){
    const result=await generateVideo({model:'google/gemini-omni-1.2-flash',input:data.prompt,response_format:{type:'video',duration:'5s',resolution:'720p',aspect_ratio:data.ratio==='1:1'?'16:9':data.ratio}});
    checked(await admin.from('generation_jobs').update({provider_id:result.id,status:'processing'}).eq('id',data.id).select('id'));emit({type:'queued',id:data.id});
   }else if(data.kind==='image'){
    const result=await generateImage({model:'openai/gpt-image-2.5-sunburst',prompt:data.prompt,n:1,size:data.ratio==='1:1'?'1024x1024':data.ratio==='9:16'?'1024x1536':'1536x1024',output_format:'png'});
    const image=result.data?.[0];if(!image?.b64_json)throw new Error('The image service returned no image.');
    const bytes=Uint8Array.from(atob(image.b64_json),c=>c.charCodeAt(0));const path=await saveAsset(user.id,data.id,new Blob([bytes],{type:'image/png'}),'png');
    checked(await admin.from('generation_jobs').update({status:'completed',asset_path:path}).eq('id',data.id).select('id'));emit({type:'done',id:data.id});
   }else{
    let conversationId=data.conversationId;
    if(data.kind==='chat'&&!conversationId){const chat=checked(await admin.from('conversations').insert({user_id:user.id,title:data.prompt.slice(0,65)}).select('id').single());conversationId=chat.id;}
    const history=conversationId?checked(await db.from('messages').select('role,content').eq('conversation_id',conversationId).order('created_at',{ascending:false}).limit(30)).reverse():[];
    const content:({type:'input_text';text:string}|{type:'input_image';image_url:string;detail:'auto'})[]=[{type:'input_text',text:data.prompt}];
    for(const path of data.attachments){const blob=checked(await db.storage.from('nova-private').download(path));if(blob.size>10*1024*1024)throw new Error('Attachments must be under 10 MB.');if(blob.type.startsWith('image/')){const signed=checked(await db.storage.from('nova-private').createSignedUrl(path,600));content.push({type:'input_image',image_url:signed.signedUrl,detail:'auto'});}else if(blob.type==='text/plain'){content.push({type:'input_text',text:(await blob.text()).slice(0,30000)});}else throw new Error('Unsupported attachment.');}
    if(conversationId)checked(await admin.from('messages').insert({conversation_id:conversationId,user_id:user.id,role:'user',content:data.prompt}).select('id'));
    const stream=await streamResponse({model:'openai/gpt-6-astra',instructions:data.kind==='rewrite'?'Rewrite the user prompt into an expressive, precise visual generation prompt. Return only the rewritten prompt.':'You are Nova, a thoughtful creative AI assistant. Be clear, helpful and honest. Format answers in readable markdown.',input:[...history.map(m=>({role:m.role==='assistant'?'assistant' as const:'user' as const,content:m.content})),{role:'user',content}]});
    let text='';let complete=false;
    for await(const event of stream){if(event.type==='response.output_text.delta'){text+=event.delta;emit({type:'delta',text:event.delta});}if(event.type==='response.completed')complete=true;if(event.type==='response.incomplete')throw new Error('The response was incomplete.');}
    if(!complete)throw new Error('The response did not finish.');
    if(conversationId)checked(await admin.from('messages').insert({conversation_id:conversationId,user_id:user.id,role:'assistant',content:text}).select('id'));
    checked(await admin.from('generation_jobs').update({status:'completed',output:text}).eq('id',data.id).select('id'));emit({type:'done',id:data.id,conversationId,text});
   }
  }catch(e){console.error('Generation failed',e instanceof GatewayError?e.toJSON():e);const unknown=e instanceof GatewayError&&e.outcome==='unknown';await admin.from('generation_jobs').update({status:unknown?'unknown':'failed',error:safeError(e)}).eq('id',data.id);emit({type:'error',message:safeError(e),discard:e instanceof GatewayError&&e.remote?.code==='content_filter'});}finally{try{controller.close();}catch{}}
 }}),{headers:{'Content-Type':'application/x-ndjson','Cache-Control':'no-store'}});
 }catch(e){return Response.json({error:safeError(e)},{status:400,headers:{'Cache-Control':'no-store'}});}
}
export async function assetRequest(request:Request,id:string){
 if(!z.uuid().safeParse(id).success)return new Response('Not found',{status:404});
 const url=new URL(request.url);let path:string|null=null;let kind='image';
 const {data:publication}=await admin.from('publications').select('asset_path,kind').eq('id',id).eq('status','approved').maybeSingle();
 if(publication){path=publication.asset_path;kind=publication.kind;}else{try{const {db,user}=await authenticated(request);const {data:job}=await db.from('generation_jobs').select('asset_path,kind').eq('id',id).eq('user_id',user.id).single();if(job){path=job.asset_path;kind=job.kind;}else{const {data:role}=await db.rpc('has_role',{_user_id:user.id,_role:'admin'});if(role){const {data:p}=await admin.from('publications').select('asset_path,kind').eq('id',id).single();if(p){path=p.asset_path;kind=p.kind;}}}}catch{return new Response('Not found',{status:404});}}
 if(!path)return new Response('Not found',{status:404});
 const {data,error}=await admin.storage.from('nova-private').createSignedUrl(path,3600,url.searchParams.has('download')?{download:`novastudio-${id}.${kind==='video'?'mp4':'png'}`} :{});
 if(error||!data)return new Response('Unavailable',{status:503});return Response.json({url:data.signedUrl},{headers:{'Cache-Control':'no-store'}});
}

export async function completeVideo(job:Database['public']['Tables']['generation_jobs']['Row']){
 if(!job.provider_id)return;
 if(job.attempts>=5){await admin.from('generation_jobs').update({status:'failed',error:'Video could not be saved after repeated download attempts.'}).eq('id',job.id);return;}
 const worker=checked(await admin.from('worker_settings').select('*').eq('id','video').single());if(worker.paused)return;
 try{
 const state=z.object({status:z.string()}).passthrough().parse(await getVideo(job.provider_id));
 if(state.status==='failed'){checked(await admin.from('generation_jobs').update({status:'failed',error:'Video generation failed. No automatic retry was started.'}).eq('id',job.id).select('id'));return;}
 if(state.status!=='completed')return;
 if(!checked(await admin.rpc('claim_video',{_id:job.id})))return;
 try{const binary=await downloadVideo(job.provider_id);if(!binary.body)throw new Error('Video content unavailable.');const path=await saveAsset(job.user_id,job.id,binary.body,'mp4');checked(await admin.from('generation_jobs').update({status:'completed',asset_path:path,locked_until:null}).eq('id',job.id).select('id'));}
 catch(e){await admin.from('generation_jobs').update({locked_until:null,error:'Could not save the video. A later completion check will retry the download.'}).eq('id',job.id);throw e;}
 }catch(e){if(e instanceof GatewayError&&[402,403,429].includes(e.httpStatus??0)){await admin.from('worker_settings').update({paused:true,pause_reason:'Video completion paused: '+e.code}).eq('id','video');}throw e;}
}
export async function finishPendingVideos(){
 const settings=checked(await admin.from('worker_settings').select('*').eq('id','video').single());if(settings.paused)return {paused:true};
 const jobs=checked(await admin.from('generation_jobs').select('*').eq('kind','video').eq('status','processing').not('provider_id','is',null).order('created_at').limit(3));
 for(const job of jobs)await completeVideo(job);
 return {checked:jobs.length};
}
