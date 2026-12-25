import { redirect } from 'next/navigation';
import { userClient } from '@/lib/supabase';
import { markPaid } from './actions';

export default async function Dashboard() {
  const supabase = await userClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: invoices } = await supabase.from('invoices').select('*').eq('owner_id', user.id);
  const { data: summary } = await supabase.from('invoice_summary').select('*').eq('owner_id', user.id);
  return (
    <main>
      <h1>Faturalar</h1>
      {summary?.map((s) => <p key={s.status}>{s.status}: {s.toplam} TL</p>)}
      <ul>
        {invoices?.map((i) => (
          <li key={i.id}>
            #{i.id} {i.amount} TL ({i.status})
            <form action={markPaid.bind(null, i.id)}><button>Ödendi</button></form>
          </li>
        ))}
      </ul>
    </main>
  );
}
