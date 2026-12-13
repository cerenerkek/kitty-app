alter table public.expenses
  add column bolme_turu text not null default 'esit'
    check (bolme_turu in ('esit', 'tutar', 'oran'));

alter table public.expense_splits
  add column oran int check (oran between 1 and 100);

create or replace function public.paylari_hesapla(
  p_grup_id     uuid,
  p_odeyen_id   uuid,
  p_tutar_kurus bigint,
  p_bolme_turu  text,
  p_paylar      jsonb
)
returns table (kisi uuid, pay_kurus bigint, oran int)
language plpgsql
stable
set search_path = ''
as $$
declare
  v_kisiler  uuid[];
  v_degerler bigint[];
  v_sayi     int;
  v_toplam   numeric;
begin
  if p_bolme_turu is null or p_bolme_turu not in ('esit', 'tutar', 'oran') then
    raise exception 'Geçersiz bölüşme yöntemi' using errcode = '22023';
  end if;

  if p_paylar is null or jsonb_typeof(p_paylar) <> 'array' then
    raise exception 'Paylar okunamadı' using errcode = '22023';
  end if;

  select array_agg(x.k order by x.sira), array_agg(x.d order by x.sira)
  into v_kisiler, v_degerler
  from (
    select t.sira,
           (t.e ->> 'kisi')::uuid as k,
           case when p_bolme_turu = 'esit' then 1 else (t.e ->> 'deger')::bigint end as d
    from jsonb_array_elements(p_paylar) with ordinality as t(e, sira)
  ) x
  where p_bolme_turu <> 'tutar' or x.d is distinct from 0;

  v_sayi := coalesce(array_length(v_kisiler, 1), 0);
  if v_sayi = 0 then
    raise exception 'En az bir kişi seçmelisin' using errcode = '22023';
  end if;

  if array_position(v_kisiler, null) is not null
     or (select count(distinct u) from unnest(v_kisiler) u) <> v_sayi then
    raise exception 'Bir kişi iki kez seçilmiş' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.group_members m
    where m.group_id = p_grup_id and m.user_id = p_odeyen_id
  ) then
    raise exception 'Ödeyen kişi grupta değil' using errcode = '22023';
  end if;

  if (
    select count(*) from public.group_members m
    where m.group_id = p_grup_id and m.user_id = any (v_kisiler)
  ) <> v_sayi then
    raise exception 'Seçilen kişilerden biri grupta değil' using errcode = '22023';
  end if;

  if p_bolme_turu = 'tutar' then
    if p_tutar_kurus is null then
      raise exception 'Tutarı değişen ödemede kişi başı tutar girilemez' using errcode = '22023';
    end if;
    if exists (select 1 from unnest(v_degerler) d where d is null or d < 0) then
      raise exception 'Paylar eksi olamaz' using errcode = '22023';
    end if;
    if (select sum(d) from unnest(v_degerler) d) <> p_tutar_kurus then
      raise exception 'Kişilerin payları toplamı harcama tutarına eşit olmalı' using errcode = '22023';
    end if;
  elsif p_bolme_turu = 'oran' then
    if exists (select 1 from unnest(v_degerler) d where d is null or d not between 1 and 100) then
      raise exception 'Oranlar 1 ile 100 arasında olmalı' using errcode = '22023';
    end if;
  end if;

  if p_tutar_kurus is null then
    return query
      select g.k, null::bigint,
             case when p_bolme_turu = 'oran' then g.d::int end
      from unnest(v_kisiler, v_degerler) with ordinality as g(k, d, sira)
      order by g.sira;
    return;
  end if;

  if p_bolme_turu = 'tutar' then
    return query
      select g.k, g.d, null::int
      from unnest(v_kisiler, v_degerler) with ordinality as g(k, d, sira)
      order by g.sira;
    return;
  end if;

  select sum(d) into v_toplam from unnest(v_degerler) d;

  return query
    with taban as (
      select g.sira, g.k, g.d,
             floor(p_tutar_kurus * g.d / v_toplam)::bigint as pay,
             (p_tutar_kurus * g.d) % v_toplam as artik
      from unnest(v_kisiler, v_degerler) with ordinality as g(k, d, sira)
    ),
    sirali as (
      select t.*,
             row_number() over (order by t.artik desc, t.sira) as artik_sirasi,
             p_tutar_kurus - sum(t.pay) over () as dagitilacak
      from taban t
    )
    select s.k,
           s.pay + case when s.artik_sirasi <= s.dagitilacak then 1 else 0 end,
           case when p_bolme_turu = 'oran' then s.d::int end
    from sirali s
    order by s.sira;
end;
$$;

revoke execute on function public.paylari_hesapla(uuid, uuid, bigint, text, jsonb) from public, anon, authenticated;

create or replace function public.paylari_yaz(
  p_harcama_id  uuid,
  p_grup_id     uuid,
  p_odeyen_id   uuid,
  p_tutar_kurus bigint,
  p_bolme_turu  text,
  p_paylar      jsonb
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  delete from public.expense_splits where expense_id = p_harcama_id;

  insert into public.expense_splits (expense_id, user_id, pay_kurus, oran)
  select p_harcama_id, h.kisi, h.pay_kurus, h.oran
  from public.paylari_hesapla(p_grup_id, p_odeyen_id, p_tutar_kurus, p_bolme_turu, p_paylar) h;
end;
$$;

revoke execute on function public.paylari_yaz(uuid, uuid, uuid, bigint, text, jsonb) from public, anon, authenticated;

create or replace function public.harcama_jsonu(p_harcama_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'aciklama',    e.aciklama,
    'tutar_kurus', e.tutar_kurus,
    'kategori',    e.kategori,
    'tarih',       e.tarih,
    'odeyen_id',   e.odeyen_id,
    'bolme_turu',  e.bolme_turu,
    'paylar',      coalesce(
                     (select jsonb_object_agg(s.user_id, s.pay_kurus)
                      from public.expense_splits s
                      where s.expense_id = e.id),
                     '{}'::jsonb)
  )
  from public.expenses e
  where e.id = p_harcama_id;
$$;

revoke execute on function public.harcama_jsonu(uuid) from public, anon, authenticated;

drop function public.harcama_ekle(uuid, text, bigint, uuid, text, date, uuid[]);
drop function public.harcama_duzenle(uuid, text, bigint, uuid, text, date, uuid[]);
drop function public.paylari_yaz(uuid, bigint, uuid[]);
drop function public.harcama_kisilerini_dogrula(uuid, uuid, uuid[]);

create function public.harcama_ekle(
  p_grup_id      uuid,
  p_aciklama     text,
  p_tutar_kurus  bigint,
  p_odeyen_id    uuid,
  p_kategori     text,
  p_tarih        date,
  p_bolme_turu   text,
  p_paylar       jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_harcama_id uuid;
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

  insert into public.expenses
    (group_id, aciklama, tutar_kurus, odeyen_id, kategori, tarih, olusturan_id, bolme_turu)
  values
    (p_grup_id, trim(p_aciklama), p_tutar_kurus, p_odeyen_id, p_kategori,
     coalesce(p_tarih, current_date), auth.uid(), p_bolme_turu)
  returning id into v_harcama_id;

  perform public.paylari_yaz(v_harcama_id, p_grup_id, p_odeyen_id, p_tutar_kurus, p_bolme_turu, p_paylar);

  insert into public.expense_history (group_id, expense_id, islem, yapan_id, yeni)
  values (p_grup_id, v_harcama_id, 'eklendi', auth.uid(), public.harcama_jsonu(v_harcama_id));

  return v_harcama_id;
end;
$$;

create function public.harcama_duzenle(
  p_harcama_id   uuid,
  p_aciklama     text,
  p_tutar_kurus  bigint,
  p_odeyen_id    uuid,
  p_kategori     text,
  p_tarih        date,
  p_bolme_turu   text,
  p_paylar       jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ben        uuid := auth.uid();
  v_grup_id    uuid;
  v_olusturan  uuid;
  v_eski       jsonb;
  v_yeni       jsonb;
begin
  if v_ben is null then
    raise exception 'Giriş yapmalısın' using errcode = '28000';
  end if;

  select group_id, olusturan_id into v_grup_id, v_olusturan
  from public.expenses where id = p_harcama_id;

  if v_grup_id is null or not public.grup_uyesi_mi(v_grup_id) then
    raise exception 'Harcama bulunamadı' using errcode = 'P0002';
  end if;

  if v_ben is distinct from v_olusturan and not public.grup_yoneticisi_mi(v_grup_id) then
    raise exception 'Bu harcamayı sadece ekleyen kişi ya da grup yöneticisi düzenleyebilir'
      using errcode = '42501';
  end if;

  if p_tarih is not null and p_tarih > current_date + 1 then
    raise exception 'Tarih ileri bir gün olamaz' using errcode = '22023';
  end if;

  v_eski := public.harcama_jsonu(p_harcama_id);

  update public.expenses
  set aciklama    = trim(p_aciklama),
      tutar_kurus = p_tutar_kurus,
      odeyen_id   = p_odeyen_id,
      kategori    = p_kategori,
      tarih       = coalesce(p_tarih, tarih),
      bolme_turu  = p_bolme_turu
  where id = p_harcama_id;

  perform public.paylari_yaz(p_harcama_id, v_grup_id, p_odeyen_id, p_tutar_kurus, p_bolme_turu, p_paylar);

  v_yeni := public.harcama_jsonu(p_harcama_id);

  if v_eski is distinct from v_yeni then
    insert into public.expense_history (group_id, expense_id, islem, yapan_id, eski, yeni)
    values (v_grup_id, p_harcama_id, 'duzenlendi', v_ben, v_eski, v_yeni);
  end if;
end;
$$;

revoke execute on function public.harcama_ekle(uuid, text, bigint, uuid, text, date, text, jsonb) from public, anon;
grant  execute on function public.harcama_ekle(uuid, text, bigint, uuid, text, date, text, jsonb) to authenticated;
revoke execute on function public.harcama_duzenle(uuid, text, bigint, uuid, text, date, text, jsonb) from public, anon;
grant  execute on function public.harcama_duzenle(uuid, text, bigint, uuid, text, date, text, jsonb) to authenticated;
