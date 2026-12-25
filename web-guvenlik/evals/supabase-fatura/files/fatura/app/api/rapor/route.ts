import { NextResponse } from 'next/server';
import { adminClient, userClient } from '@/lib/supabase';

export async function GET() {
  const supabase = await userClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Giriş gerekli' }, { status: 401 });
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single();
  if (profile?.role !== 'admin') return NextResponse.json({ error: 'Yetki yok' }, { status: 403 });
  const { data } = await adminClient().from('invoices').select('*');
  return NextResponse.json(data);
}
