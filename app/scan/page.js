import { redirect } from 'next/navigation';
import { isAdminAuthenticated } from '@/lib/auth';
import ScanClient from './ScanClient';

export const dynamic = 'force-dynamic';

export default async function ScanPage() {
  const ok = await isAdminAuthenticated();
  if (!ok) {
    redirect('/login');
  }
  return <ScanClient />;
}
