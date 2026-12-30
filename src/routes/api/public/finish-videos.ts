import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';
import { finishPendingVideos } from '@/lib/workspace.server';
export const Route=createFileRoute('/api/public/finish-videos')({
 server:{handlers:{POST:async({request})=>{
  const denied=await authenticateCronRequest(request);
  if(denied)return denied;
  try{return Response.json(await finishPendingVideos());}
  catch{return Response.json({error:'Video completion is temporarily unavailable.'},{status:503});}
 }}}
});
