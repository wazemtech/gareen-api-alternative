'use client';
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { ApiExplorer } from '../../components/console/api-explorer';
function Playground() { const search = useSearchParams(); return <ApiExplorer initialEndpoint={search.get('endpoint') || (search.get('instance')?'GET /api/v1/instances/:id':undefined)} initialInstance={search.get('instance') || undefined}/>; }
export default function Page() { return <Suspense fallback={<p>Loading API catalog…</p>}><Playground/></Suspense>; }
