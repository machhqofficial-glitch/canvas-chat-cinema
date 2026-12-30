import { createFileRoute, Link } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { galleryData } from '@/lib/workspace.functions';
import { meta } from '@/lib/nova';
import { useEffect, useState } from 'react';
import { assetUrl } from '@/components/workspace';
import { Compass, ArrowUpRight, Image, Film } from 'lucide-react';
const options=queryOptions({queryKey:['gallery'],queryFn:()=>galleryData()});
export const Route=createFileRoute('/gallery')({head:()=>meta('Public showcase'),loader:({context})=>context.queryClient.ensureQueryData(options),component:Gallery,errorComponent:()=> <div className="page-empty">The showcase could not load. Please refresh to try again.</div>,notFoundComponent:()=> <div className="page-empty">Showcase not found.</div>});
function Gallery(){const {data}=useSuspenseQuery(options);return <div className="content-page"><span className="welcome-pill"><Compass size={14}/> THE NOVA SHOWCASE</span><h1>A world of a little more imagination.</h1><p className="page-intro">Original ideas, brought to life. Explore creations from the Nova community.</p>{data.length?<div className="job-grid">{data.map(p=><GalleryCard key={p.id} publication={p}/>)}</div>:<div className="gallery-empty"><span className="empty-orbit"><Sparkle/></span><h2>The next great creation could be yours.</h2><p>Our community canvas is waiting. Create an image or film,<br/>then submit it to the showcase for review.</p><Link to="/images" className="primary-button">Create something <ArrowUpRight size={16}/></Link><span className="muted">Only reviewed and approved creations appear here.</span></div>}</div>}
function Sparkle(){return <Compass size={35}/>}
function GalleryCard({publication:p}:{publication:Awaited<ReturnType<typeof galleryData>>[number]}){const [url,setUrl]=useState('');useEffect(()=>{void assetUrl(p.id).then(setUrl).catch(()=>{});},[p.id]);return <Link to="/share/$id" params={{id:p.id}} className="gallery-card">{url&&(p.kind==='video'?<video preload="none" src={url}/>:<img src={url} alt={p.title} loading="lazy"/>)}<div><span>{p.kind==='video'?<Film size={14}/>:<Image size={14}/>} {p.kind} </span><h3>{p.title}</h3><ArrowUpRight size={18}/></div></Link>}
