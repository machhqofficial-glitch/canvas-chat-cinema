import { createFileRoute } from '@tanstack/react-router';
import { Creator } from '@/components/creator';
import { meta } from '@/lib/nova';
export const Route=createFileRoute('/images')({head:()=>meta('Image studio'),component:()=> <Creator kind="image"/>});
