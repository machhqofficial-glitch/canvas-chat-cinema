import { createFileRoute } from '@tanstack/react-router';
import { workspaceRequest } from '@/lib/workspace.server';
export const Route=createFileRoute('/api/workspace')({server:{handlers:{POST:({request})=>workspaceRequest(request)}}});
