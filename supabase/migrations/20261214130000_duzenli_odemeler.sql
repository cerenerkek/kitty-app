create table public.duzenli_odemeler (
  id            uuid primary key default gen_random_uuid(),
  group_id      uuid not null references public.groups (id) on delete cascade,
  aciklama      text not null check (char_length(trim(aciklama)) between 1 and 80),
  tutar_kurus   bigint check (tutar_kurus is null or (tutar_kurus > 0 and tutar_kurus <= 100000000)),
  odeyen_id     uuid not null references public.profiles (id),
  kategori      text not null check (
                  kategori in ('market', 'fatura', 'kira', 'ulasim', 'yemek', 'eglence', 'diger')
                ),
  bolme_turu    text not null check (bolme_turu in ('esit', 'tutar', 'oran')),
  paylar        jsonb not null,
  gun           smallint not null check (gun between 1 and 28),
  baslangic     date not null,
  son_donem     date,
  aktif         boolean not null default true,
  durma_nedeni  text,
  olusturan_id  uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  check (tutar_kurus is not null or bolme_turu <> 'tutar')
);

create index duzenli_odemeler_group_idx on public.duzenli_odemeler (group_id);

alter table public.duzenli_odemeler enable row level security;

revoke all on public.duzenli_odemeler from anon, authenticated;
grant select on public.duzenli_odemeler to authenticated;

create policy "Grup uyeleri duzenli odemeleri gorebilir"
  on public.duzenli_odemeler for select
  to authenticated
  using (public.grup_uyesi_mi(group_id));

alter table public.expenses
  add column duzenli_id uuid references public.duzenli_odemeler (id) on delete set null,
  add column donem date,
  add constraint expenses_duzenli_donem_tekil unique (duzenli_id, donem);

create or replace function public.bugun_istanbul()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Europe/Istanbul')::date;
$$;

revoke execute on function public.bugun_istanbul() from public, anon;
grant  execute on function public.bugun_istanbul() to authenticated;

create or replace function public.duzenli_odeme_isle(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  r           public.duzenli_odemeler;
  v_bugun     date := public.bugun_istanbul();
  v_donem     date := date_trunc('month', public.bugun_istanbul())::date;
  v_vade      date;
  v_harcama   uuid;
begin
  select * into r from public.duzenli_odemeler where id = p_id for update;
  if not found or not r.aktif or r.tutar_kurus is null then
    return false;
  end if;

  v_vade := v_donem + (r.gun - 1);
  if v_vade > v_bugun or v_donem < r.baslangic or r.son_donem >= v_donem then
    return false;
  end if;

  if exists (
    select 1 from public.expenses e
    where e.duzenli_id = r.id and e.donem = v_donem
  ) then
    return false;
  end if;

  begin
    insert into public.expenses
      (group_id, aciklama, tutar_kurus, odeyen_id, kategori, tarih,
       olusturan_id, bolme_turu, duzenli_id, donem)
    values
      (r.group_id, r.aciklama, r.tutar_kurus, r.odeyen_id, r.kategori, v_vade,
       r.olusturan_id, r.bolme_turu, r.id, v_donem)
    returning id into v_harcama;

    perform public.paylari_yaz(v_harcama, r.group_id, r.odeyen_id,
                               r.tutar_kurus, r.bolme_turu, r.paylar);

    insert into public.expense_history (group_id, expense_id, islem, yapan_id, yeni)
    values (r.group_id, v_harcama, 'eklendi', r.olusturan_id, public.harcama_jsonu(v_harcama));

    update public.duzenli_odemeler set son_donem = v_donem where id = r.id;
  exception when others then
    update public.duzenli_odemeler
    set aktif = false,
        durma_nedeni = sqlerrm
    where id = r.id;
    return false;
  end;

  return true;
end;
$$;

revoke execute on function public.duzenli_odeme_isle(uuid) from public, anon, authenticated;

create or replace function public.duzenli_odemeleri_isle()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id    uuid;
  v_sayi  int := 0;
begin
  for v_id in
    select id from public.duzenli_odemeler
    where aktif and tutar_kurus is not null
  loop
    if public.duzenli_odeme_isle(v_id) then
      v_sayi := v_sayi + 1;
    end if;
  end loop;
  return v_sayi;
end;
$$;

revoke execute on function public.duzenli_odemeleri_isle() from public, anon, authenticated;

create or replace function public.duzenli_yetkisi(p_id uuid)
returns public.duzenli_odemeler
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.duzenli_odemeler;
begin
  if auth.uid() is null then
    raise exception 'Giriş yapmalısın' using errcode = '28000';
  end if;

  select * into r from public.duzenli_odemeler where id = p_id for update;
  if not found or not public.grup_uyesi_mi(r.group_id) then
    raise exception 'Düzenli ödeme bulunamadı' using errcode = 'P0002';
  end if;

  if auth.uid() is distinct from r.olusturan_id and not public.grup_yoneticisi_mi(r.group_id) then
    raise exception 'Bunu sadece ekleyen kişi ya da grup yöneticisi değiştirebilir'
      using errcode = '42501';
  end if;

  return r;
end;
$$;

revoke execute on function public.duzenli_yetkisi(uuid) from public, anon, authenticated;

create or replace function public.duzenli_kaydet(
  p_id           uuid,
  p_grup_id      uuid,
  p_aciklama     text,
  p_tutar_kurus  bigint,
  p_odeyen_id    uuid,
  p_kategori     text,
  p_gun          int,
  p_bolme_turu   text,
  p_paylar       jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id     uuid := p_id;
  v_bugun  date := public.bugun_istanbul();
  r        public.duzenli_odemeler;
begin
  if auth.uid() is null then
    raise exception 'Giriş yapmalısın' using errcode = '28000';
  end if;

  if not public.grup_uyesi_mi(p_grup_id) then
    raise exception 'Bu grubun üyesi değilsin' using errcode = '42501';
  end if;

  if p_gun is null or p_gun not between 1 and 28 then
    raise exception 'Gün 1 ile 28 arasında olmalı' using errcode = '22023';
  end if;

  perform * from public.paylari_hesapla(p_grup_id, p_odeyen_id, p_tutar_kurus, p_bolme_turu, p_paylar);

  if v_id is null then
    insert into public.duzenli_odemeler
      (group_id, aciklama, tutar_kurus, odeyen_id, kategori, bolme_turu, paylar, gun, baslangic)
    values
      (p_grup_id, trim(p_aciklama), p_tutar_kurus, p_odeyen_id, p_kategori,
       p_bolme_turu, p_paylar, p_gun,
       case when extract(day from v_bugun) <= p_gun
            then date_trunc('month', v_bugun)::date
            else (date_trunc('month', v_bugun) + interval '1 month')::date
       end)
    returning id into v_id;
  else
    r := public.duzenli_yetkisi(v_id);
    if r.group_id <> p_grup_id then
      raise exception 'Düzenli ödeme bulunamadı' using errcode = 'P0002';
    end if;

    update public.duzenli_odemeler
    set aciklama     = trim(p_aciklama),
        tutar_kurus  = p_tutar_kurus,
        odeyen_id    = p_odeyen_id,
        kategori     = p_kategori,
        bolme_turu   = p_bolme_turu,
        paylar       = p_paylar,
        gun          = p_gun,
        aktif        = true,
        durma_nedeni = null
    where id = v_id;
  end if;

  perform public.duzenli_odeme_isle(v_id);
  return v_id;
end;
$$;

create or replace function public.duzenli_durumu(p_id uuid, p_aktif boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.duzenli_odemeler;
begin
  r := public.duzenli_yetkisi(p_id);

  if p_aktif then
    perform * from public.paylari_hesapla(r.group_id, r.odeyen_id, r.tutar_kurus, r.bolme_turu, r.paylar);
  end if;

  update public.duzenli_odemeler
  set aktif = p_aktif,
      durma_nedeni = null
  where id = p_id;

  if p_aktif then
    perform public.duzenli_odeme_isle(p_id);
  end if;
end;
$$;

create or replace function public.duzenli_sil(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.duzenli_yetkisi(p_id);
  delete from public.duzenli_odemeler where id = p_id;
end;
$$;

revoke execute on function public.duzenli_kaydet(uuid, uuid, text, bigint, uuid, text, int, text, jsonb) from public, anon;
grant  execute on function public.duzenli_kaydet(uuid, uuid, text, bigint, uuid, text, int, text, jsonb) to authenticated;
revoke execute on function public.duzenli_durumu(uuid, boolean) from public, anon;
grant  execute on function public.duzenli_durumu(uuid, boolean) to authenticated;
revoke execute on function public.duzenli_sil(uuid) from public, anon;
grant  execute on function public.duzenli_sil(uuid) to authenticated;

drop function public.harcama_ekle(uuid, text, bigint, uuid, text, date, text, jsonb);

create function public.harcama_ekle(
  p_grup_id      uuid,
  p_aciklama     text,
  p_tutar_kurus  bigint,
  p_odeyen_id    uuid,
  p_kategori     text,
  p_tarih        date,
  p_bolme_turu   text,
  p_paylar       jsonb,
  p_duzenli_id   uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_harcama_id uuid;
  v_donem      date;
begin
  if auth.uid() is null then
    raise exception 'Giriş yapmalısın' using errcode = '28000';
  end if;

  if not public.grup_uyesi_mi(p_grup_id) then
    raise exception 'Bu grubun üyesi değilsin' using errcode = '42501';
  end if;

  if p_tarih is not null and p_tarih > current_date + 1 then
    raise exception 'Tarih ileri bir gün olamaz' using errcode = '22023';
  end if;

  if p_duzenli_id is not null then
    if not exists (
      select 1 from public.duzenli_odemeler d
      where d.id = p_duzenli_id and d.group_id = p_grup_id and d.tutar_kurus is null
    ) then
      raise exception 'Düzenli ödeme bulunamadı' using errcode = '22023';
    end if;
    v_donem := date_trunc('month', public.bugun_istanbul())::date;
  end if;

  insert into public.expenses
    (group_id, aciklama, tutar_kurus, odeyen_id, kategori, tarih,
     olusturan_id, bolme_turu, duzenli_id, donem)
  values
    (p_grup_id, trim(p_aciklama), p_tutar_kurus, p_odeyen_id, p_kategori,
     coalesce(p_tarih, current_date), auth.uid(), p_bolme_turu, p_duzenli_id, v_donem)
  returning id into v_harcama_id;

  perform public.paylari_yaz(v_harcama_id, p_grup_id, p_odeyen_id, p_tutar_kurus, p_bolme_turu, p_paylar);

  insert into public.expense_history (group_id, expense_id, islem, yapan_id, yeni)
  values (p_grup_id, v_harcama_id, 'eklendi', auth.uid(), public.harcama_jsonu(v_harcama_id));

  return v_harcama_id;
end;
$$;

revoke execute on function public.harcama_ekle(uuid, text, bigint, uuid, text, date, text, jsonb, uuid) from public, anon;
grant  execute on function public.harcama_ekle(uuid, text, bigint, uuid, text, date, text, jsonb, uuid) to authenticated;

create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'duzenli-odemeler',
  '5 3 * * *',
  $$select public.duzenli_odemeleri_isle()$$
);
