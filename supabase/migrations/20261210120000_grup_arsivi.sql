create table public.arsivlenen_gruplar (
  group_id           uuid not null references public.groups (id) on delete cascade,
  user_id            uuid not null default auth.uid(),
  arsivlenme_zamani  timestamptz not null default now(),
  primary key (group_id, user_id),
  foreign key (group_id, user_id)
    references public.group_members (group_id, user_id) on delete cascade
);

create index arsivlenen_gruplar_user_id_idx on public.arsivlenen_gruplar (user_id);

alter table public.arsivlenen_gruplar enable row level security;

revoke all on public.arsivlenen_gruplar from anon, authenticated;
grant select, insert, delete on public.arsivlenen_gruplar to authenticated;

create policy "Kendi arsivini gorebilir"
  on public.arsivlenen_gruplar for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "Uyesi oldugu grubu kendi adina arsivleyebilir"
  on public.arsivlenen_gruplar for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and public.grup_uyesi_mi(group_id)
  );

create policy "Kendi arsivinden cikarabilir"
  on public.arsivlenen_gruplar for delete
  to authenticated
  using (user_id = (select auth.uid()));