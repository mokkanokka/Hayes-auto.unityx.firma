-- Hayes Auto: ennakkopalkat ja muokattava palkanmaksu
alter table public.payroll_payments
  add column if not exists is_advance boolean not null default false;

drop policy if exists "Hayes admins read payroll payments" on public.payroll_payments;
drop policy if exists "Hayes admins and owners read payroll payments" on public.payroll_payments;
create policy "Hayes admins and owners read payroll payments" on public.payroll_payments
for select to authenticated
using (employee_id=auth.uid() or public.is_hayes_admin());
grant select on public.payroll_payments to authenticated;

drop function if exists public.record_hayes_payroll_payment(uuid,text,text,numeric,jsonb,text);
create or replace function public.record_hayes_payroll_payment(
  p_employee_id uuid,
  p_employee_name text,
  p_payment_type text,
  p_amount numeric,
  p_invoice_ids jsonb default '[]'::jsonb,
  p_note text default null,
  p_is_advance boolean default false
) returns public.payroll_payments
language plpgsql security definer set search_path=public
as $$
declare
  v_ids text[];
  v_expected numeric(12,2);
  v_payment public.payroll_payments;
  v_count integer;
  v_last_regular timestamptz;
begin
  if not public.is_hayes_admin() then raise exception 'Ei käyttöoikeutta palkanmaksuun.'; end if;
  if p_payment_type not in ('salary','bonus') then raise exception 'Virheellinen maksutyyppi.'; end if;
  if coalesce(p_amount,0)<=0 then raise exception 'Maksettavan summan pitää olla positiivinen.'; end if;
  select max(created_at) into v_last_regular from public.payroll_payments
    where employee_id=p_employee_id and payment_type='salary' and not is_advance;
  select coalesce(array_agg(value), '{}') into v_ids
    from jsonb_array_elements_text(coalesce(p_invoice_ids,'[]'::jsonb));
  if p_payment_type='salary' then
    if p_is_advance then
      if coalesce(array_length(v_ids,1),0)>0 then raise exception 'Ennakkomaksu ei saa kuitata laskuja maksetuiksi.'; end if;
      select coalesce(sum(coalesce(i.commission_amount,round(coalesce(i.net_amount,i.amount*0.65)*coalesce(i.commission_rate,30)/100,2))),0)
        into v_expected from public.invoices i
        where i.created_by=p_employee_id
          and not exists(select 1 from public.payroll_payments pp where pp.payment_type='salary' and not pp.is_advance and pp.invoice_ids @> array[i.id::text]);
      v_expected:=v_expected-coalesce((select sum(amount) from public.payroll_payments where employee_id=p_employee_id and payment_type='salary' and is_advance and (v_last_regular is null or created_at>v_last_regular)),0);
    else
      if coalesce(array_length(v_ids,1),0)=0 then raise exception 'Ei maksettavia laskuja.'; end if;
      if exists(select 1 from public.payroll_payments where invoice_ids && v_ids) then
        raise exception 'Jokin laskuista on jo merkitty maksetuksi. Päivitä sivu ja yritä uudelleen.';
      end if;
      select count(*),coalesce(sum(coalesce(i.commission_amount,round(coalesce(i.net_amount,i.amount*0.65)*coalesce(i.commission_rate,30)/100,2))),0)
        into v_count,v_expected from public.invoices i where i.id::text=any(v_ids) and i.created_by=p_employee_id;
      if v_count<>array_length(v_ids,1) then raise exception 'Laskut eivät täsmää työntekijän avoimiin laskuihin.'; end if;
      v_expected:=v_expected-coalesce((select sum(amount) from public.payroll_payments where employee_id=p_employee_id and payment_type='salary' and is_advance and (v_last_regular is null or created_at>v_last_regular)),0);
    end if;
    if v_expected<0 then v_expected:=0; end if;
    if p_amount>v_expected+0.02 then raise exception 'Maksettava summa ylittää kertyneen palkan.'; end if;
    if abs(p_amount-v_expected)>0.02 and coalesce(trim(p_note),'')='' then raise exception 'Muokatulle palkkasummalle tarvitaan perustelu.'; end if;
  else
    v_ids:='{}';
  end if;
  insert into public.payroll_payments(employee_id,employee_name,payment_type,amount,invoice_ids,note,created_by,is_advance)
  values(p_employee_id,left(coalesce(p_employee_name,'Työntekijä'),120),p_payment_type,p_amount,
    case when p_payment_type='salary' and not p_is_advance then v_ids else '{}'::text[] end,
    left(coalesce(p_note,''),300),auth.uid(),coalesce(p_is_advance,false))
  returning * into v_payment;
  return v_payment;
end;
$$;
grant execute on function public.record_hayes_payroll_payment(uuid,text,text,numeric,jsonb,text,boolean) to authenticated;
notify pgrst, 'reload schema';
