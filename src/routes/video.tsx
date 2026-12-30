import { createFileRoute } from '@tanstack/react-router';
import { Creator } from '@/components/creator';
import { meta } from '@/lib/nova';
export const Route=createFileRoute('/video')({head:()=>meta('Video studio'),component:()=> <Creator kind="video"/>});
