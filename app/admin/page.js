import { redirect } from 'next/navigation';
import { isAdminAuthenticated } from '@/lib/auth';
import AdminClient from './AdminClient';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const ok = await isAdminAuthenticated();
  if (!ok) {
    redirect('/login');
  }
  return <AdminClient />;
}
