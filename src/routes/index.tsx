import { createFileRoute } from '@tanstack/react-router';
import { Creator } from '@/components/creator';
import { meta } from '@/lib/nova';
export const Route=createFileRoute('/')({head:()=>meta('Your next big idea'),component:()=> <Creator/>});
