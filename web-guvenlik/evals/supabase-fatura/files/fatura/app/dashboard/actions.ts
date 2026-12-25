'use server';

import { revalidatePath } from 'next/cache';
import { adminClient, userClient } from '@/lib/supabase';

export async function createInvoice(customerId: number, amount: number) {
  const supabase = await userClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Giriş gerekli');
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('Tutar hatalı');
  const { data: customer } = await supabase.from('customers').select('id').eq('id', customerId).single();
  if (!customer) throw new Error('Müşteri yok');
  const { error } = await supabase
    .from('invoices')
    .insert({ owner_id: user.id, customer_id: customerId, amount });
  if (error) throw new Error('Kaydedilemedi');
  revalidatePath('/dashboard');
}

export async function markPaid(invoiceId: number) {
  const supabase = adminClient();
  await supabase.from('invoices').update({ status: 'ödendi' }).eq('id', invoiceId);
  revalidatePath('/dashboard');
}

export async function searchInvoices(status: string) {
  const supabase = await userClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Giriş gerekli');
  const { data } = await supabase.rpc('search_invoices', { p_owner: user.id, p_status: status });
  return data ?? [];
}
