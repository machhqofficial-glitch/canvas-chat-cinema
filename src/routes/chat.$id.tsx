import { createFileRoute } from '@tanstack/react-router';
import { Creator } from '@/components/creator';
import { meta } from '@/lib/nova';
import { useWorkspace } from '@/components/workspace';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
export const Route=createFileRoute('/chat/$id')({head:()=>meta('Conversation'),component:Chat});
function Chat(){const {id}=Route.useParams();const {user,auth}=useWorkspace();const q=useQuery({queryKey:['chat',user?.id,id],enabled:!!user,queryFn:async()=>{const {data,error}=await supabase.from('messages').select('role,content').eq('conversation_id',id).order('created_at');if(error)throw error;return data;}});if(!user)return <div className="page-empty"><h1>Your conversations are private.</h1><p>Sign in to open your chat history.</p><button className="primary-button" onClick={auth}>Sign in</button></div>;if(q.isPending)return <div className="page-empty">Opening your conversation…</div>;if(q.error)return <div className="page-empty">Could not load this conversation. <button onClick={()=>void q.refetch()}>Try again</button></div>;return <Creator key={id} conversationId={id} initialMessages={q.data}/>;}
