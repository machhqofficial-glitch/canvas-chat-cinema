import { createFileRoute } from '@tanstack/react-router';
import { assetRequest } from '@/lib/workspace.server';
export const Route=createFileRoute('/api/assets/$id')({server:{handlers:{GET:({request,params})=>assetRequest(request,params.id)}}});
