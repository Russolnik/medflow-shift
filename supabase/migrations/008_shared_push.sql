create extension if not exists pg_net;
create table public.medflow_push_config (
 id boolean primary key default true check(id),
 webhook text not null default (gen_random_uuid()::text || gen_random_uuid()::text),
 vapid jsonb
);
create table public.medflow_push_devices (
 endpoint text primary key, subscription jsonb not null, level text not null,
 shift_id uuid not null, user_id uuid not null,
 foreign key (shift_id,user_id) references public.medflow_shift_members(shift_id,user_id) on delete cascade
);
alter table public.medflow_push_config enable row level security;
alter table public.medflow_push_devices enable row level security;
revoke all on public.medflow_push_config,public.medflow_push_devices from public, anon, authenticated;
grant select,update on public.medflow_push_config to service_role;
grant select,insert,update,delete on public.medflow_push_devices to service_role;
insert into public.medflow_push_config(id) values(true);
create function public.medflow_notify_new_tasks() returns trigger
language plpgsql security definer set search_path='' as $$
declare task_ids jsonb; token text;
begin
 if not exists(select 1 from public.medflow_push_devices where shift_id=new.id) then return new; end if;
 select jsonb_agg(item->>'id') into task_ids from jsonb_array_elements(new.payload->'incoming') item
 where item->>'inboxStatus'='pending' and not exists(
 select 1 from jsonb_array_elements(old.payload->'incoming') prev where prev->>'id'=item->>'id' and prev->>'inboxStatus'='pending');
 if task_ids is not null then
 select webhook into token from public.medflow_push_config where id;
 perform net.http_post(url:='https://lzntgijkwzrptvkgetyx.supabase.co/functions/v1/medflow-push',
 headers:=jsonb_build_object('Content-Type','application/json','x-medflow-hook',token),
 body:=jsonb_build_object('shift',new.id,'ids',task_ids,'sender',auth.uid()),timeout_milliseconds:=15000);
 end if;
 return new;
end $$;
revoke all on function public.medflow_notify_new_tasks() from public,anon,authenticated;
create trigger medflow_push_new_tasks after update of payload on public.medflow_shifts
for each row execute function public.medflow_notify_new_tasks();
