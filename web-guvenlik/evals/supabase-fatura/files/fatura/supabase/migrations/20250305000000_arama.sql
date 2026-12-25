create function public.search_invoices(p_owner uuid, p_status text)
returns setof public.invoices
language plpgsql
security definer
as $$
begin
  return query execute
    'select * from public.invoices where owner_id = ''' || p_owner || ''' and status = ''' || p_status || '''';
end;
$$;
