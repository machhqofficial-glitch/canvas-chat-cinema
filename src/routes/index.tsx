import { createFileRoute } from '@tanstack/react-router';
import { useWorkspace } from '@/components/workspace';
import { Creator } from '@/components/creator';
import { meta } from '@/lib/nova';
export const Route=createFileRoute('/')({head:()=>meta('Your next big idea'),component:Home});

function Home(){const {newChatVersion}=useWorkspace();return <Creator key={newChatVersion}/>;}
