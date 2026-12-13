import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { UyeListesi } from "@/components/uye-listesi";
import { DavetPaylas } from "@/components/davet-paylas";
import { HarcamaFormu } from "@/components/harcama-formu";
import { HarcamaListesi, type Harcama } from "@/components/harcama-listesi";
import { BakiyeKarti } from "@/components/bakiye-karti";
import { OdemeGecmisi, type OdemeKaydi } from "@/components/odeme-gecmisi";
import {
  DegisiklikGecmisi,
  type GecmisKaydi,
} from "@/components/degisiklik-gecmisi";
import { ChartPie } from "lucide-react";
import { DOLDURUCU_SARMAL } from "@/lib/doldurucu";
import { buttonVariants } from "@/components/ui/button";
import { bugunIstanbul } from "@/lib/tarih";
import { bolmeTuruMu } from "@/lib/bolusme";
import { buAyBekliyor, donemi, sonrakiTarih } from "@/lib/duzenli";
import {
  DuzenliOdemeler,
  type DuzenliKural,
} from "@/components/duzenli-odemeler";

export const metadata: Metadata = { title: "Grup · Kitty" };

const UUID_KALIBI =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type DuzenliSatiri = {
  id: string;
  aciklama: string;
  tutar_kurus: number | null;
  odeyen_id: string;
  kategori: string;
  bolme_turu: string;
  paylar: { kisi: string; deger?: number }[];
  gun: number;
  baslangic: string;
  son_donem: string | null;
  aktif: boolean;
  durma_nedeni: string | null;
  olusturan_id: string | null;
};

type Uye = {
  user_id: string;
  rol: "admin" | "uye";
  profiles: { ad_soyad: string } | null;
};

export default async function GrupDetaySayfasi({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ duzenli?: string | string[] }>;
}) {
  const { id } = await params;
  const { duzenli: secilenDuzenli } = await searchParams;
  if (!UUID_KALIBI.test(id)) notFound();

  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/giris");

  const bugun = bugunIstanbul();
  const buDonem = donemi(bugun);

  const [
    { data: grup },
    { data: uyeler },
    { data: harcamalar },
    { data: bakiyeVerisi },
    { data: odemeKayitlari },
    { data: gecmis },
    { data: eskiUyeler },
    { data: arsivKaydi },
    { data: duzenliler },
    { data: buAyGirilenler },
  ] = await Promise.all([
    supabase.from("groups").select("id, ad").eq("id", id).maybeSingle(),

    supabase
      .from("group_members")
      .select("user_id, rol, profiles(ad_soyad)")
      .eq("group_id", id)
      .order("katilma_tarihi")
      .overrideTypes<Uye[], { merge: false }>(),

    supabase
      .from("expenses")
      .select(
        "id, aciklama, tutar_kurus, kategori, tarih, odeyen_id, olusturan_id, fis_yolu, duzenli_id, expense_splits(user_id, pay_kurus)",
      )
      .eq("group_id", id)
      .order("tarih", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(50)
      .overrideTypes<Harcama[], { merge: false }>(),

    supabase.rpc("grup_bakiyeleri", { p_grup_id: id }),

    supabase
      .from("settlements")
      .select("id, odeyen_id, alan_id, tutar_kurus, tarih")
      .eq("group_id", id)
      .order("tarih", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(20)
      .overrideTypes<OdemeKaydi[], { merge: false }>(),

    supabase
      .from("expense_history")
      .select("id, expense_id, islem, yapan_id, eski, yeni, zaman")
      .eq("group_id", id)
      .order("zaman", { ascending: false })
      .limit(10)
      .overrideTypes<GecmisKaydi[], { merge: false }>(),

    supabase.rpc("eski_uye_adlari", { p_grup_id: id }),

    supabase
      .from("arsivlenen_gruplar")
      .select("group_id")
      .eq("group_id", id)
      .maybeSingle(),

    supabase
      .from("duzenli_odemeler")
      .select(
        "id, aciklama, tutar_kurus, odeyen_id, kategori, bolme_turu, paylar, gun, baslangic, son_donem, aktif, durma_nedeni, olusturan_id",
      )
      .eq("group_id", id)
      .order("gun")
      .order("created_at")
      .overrideTypes<DuzenliSatiri[], { merge: false }>(),

    supabase
      .from("expenses")
      .select("duzenli_id")
      .eq("group_id", id)
      .eq("donem", buDonem)
      .not("duzenli_id", "is", null),
  ]);
  if (!grup) notFound();

  const fisYollari = (harcamalar ?? [])
    .map((h) => h.fis_yolu)
    .filter((y): y is string => Boolean(y));
  const fisLinkleri = new Map<string, string>();
  if (fisYollari.length > 0) {
    const { data: imzali } = await supabase.storage
      .from("fisler")
      .createSignedUrls(fisYollari, 60 * 60);
    for (const s of imzali ?? []) {
      if (s.path && s.signedUrl) fisLinkleri.set(s.path, s.signedUrl);
    }
  }

  const yoneticiyim =
    uyeler?.some((u) => u.user_id === user.id && u.rol === "admin") ?? false;

  const kisiler = (uyeler ?? []).map((u) => ({
    id: u.user_id,
    ad: u.profiles?.ad_soyad ?? "İsimsiz",
  }));
  const isimler = new Map(kisiler.map((k) => [k.id, k.ad]));
  for (const e of (eskiUyeler ?? []) as {
    kisi_id: string;
    ad_soyad: string;
  }[]) {
    isimler.set(e.kisi_id, `${e.ad_soyad} (ayrıldı)`);
  }

  const bakiyeler = (
    (bakiyeVerisi ?? []) as { uye_id: string; net_kurus: number }[]
  ).map((b) => ({ id: b.uye_id, net: Number(b.net_kurus) }));

  const girilenler = new Set(
    (buAyGirilenler ?? []).map((e) => e.duzenli_id as string),
  );
  const kurallar: DuzenliKural[] = (duzenliler ?? []).map((r) => {
    const takvim = {
      gun: r.gun,
      baslangic: r.baslangic,
      islendiMi: (donem: string) =>
        r.tutar_kurus === null
          ? donem === buDonem && girilenler.has(r.id)
          : r.son_donem !== null && r.son_donem >= donem,
    };
    return {
      id: r.id,
      aciklama: r.aciklama,
      tutarKurus: r.tutar_kurus === null ? null : Number(r.tutar_kurus),
      odeyenId: r.odeyen_id,
      kategori: r.kategori,
      bolmeTuru: bolmeTuruMu(r.bolme_turu) ? r.bolme_turu : "esit",
      paylar: r.paylar,
      gun: r.gun,
      aktif: r.aktif,
      durmaNedeni: r.durma_nedeni,
      sonraki: sonrakiTarih(takvim, bugun),
      bekliyor:
        r.tutar_kurus === null && r.aktif && buAyBekliyor(takvim, bugun),
      degistirebilir: r.olusturan_id === user.id || yoneticiyim,
    };
  });

  const taslakKurali = kurallar.find(
    (k) => k.id === secilenDuzenli && k.bekliyor,
  );
  const taslak = taslakKurali && {
    aciklama: taslakKurali.aciklama,
    tutar: "",
    kategori: taslakKurali.kategori,
    tarih: bugun,
    odeyen: taslakKurali.odeyenId,
    bolmeTuru: taslakKurali.bolmeTuru,
    bolunenler: taslakKurali.paylar.map((p) => p.kisi),
    payDegerleri: Object.fromEntries(
      taslakKurali.paylar.map((p) => [p.kisi, String(p.deger ?? 1)]),
    ),
    duzenliId: taslakKurali.id,
  };

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 py-8 lg:max-w-none lg:px-6">
      <Link href="/gruplar" className="text-sm text-muted-foreground lg:hidden">
        ← Gruplarım
      </Link>

      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <h1 className="truncate text-2xl font-bold">{grup.ad}</h1>
          {arsivKaydi && (
            <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
              Arşivde
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href={`/gruplar/${grup.id}/ozet`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ChartPie aria-hidden />
            Aylık özet
          </Link>
        </div>
      </div>

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:items-stretch xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="contents lg:flex lg:flex-col lg:gap-6">
          <div className="order-1 lg:order-none">
            <BakiyeKarti
              grupId={grup.id}
              bakiyeler={bakiyeler}
              kisiler={kisiler}
              isimler={isimler}
              benimId={user.id}
              bugun={bugun}
            />
          </div>
          <div className="order-7 lg:order-none">
            <UyeListesi
              grupId={grup.id}
              uyeler={kisiler.map((k) => ({
                ...k,
                rol: uyeler?.find((u) => u.user_id === k.id)?.rol ?? "uye",
              }))}
              benimId={user.id}
              yoneticiyim={yoneticiyim}
              bakiyeler={Object.fromEntries(
                bakiyeler.map((b) => [b.id, b.net]),
              )}
            />
          </div>
          <div className="order-8 lg:order-none">
            <DavetPaylas grupId={grup.id} grupAdi={grup.ad} />
          </div>
          <div className={`order-5 lg:order-none ${DOLDURUCU_SARMAL.lg}`}>
            <OdemeGecmisi
              odemeler={odemeKayitlari ?? []}
              isimler={isimler}
              benimId={user.id}
              doldur="lg"
            />
          </div>
        </div>

        <div className="contents lg:flex lg:flex-col lg:gap-6">
          <div id="harcama-ekle" className="order-2 scroll-mt-20 lg:order-none">
            <HarcamaFormu
              key={taslak?.duzenliId ?? "yeni"}
              grupId={grup.id}
              kisiler={kisiler}
              benimId={user.id}
              bugun={bugun}
              taslak={taslak}
            />
          </div>
          <div className={`order-3 lg:order-none ${DOLDURUCU_SARMAL.lg}`}>
            <HarcamaListesi
              grupId={grup.id}
              harcamalar={harcamalar ?? []}
              isimler={isimler}
              benimId={user.id}
              yoneticiyim={yoneticiyim}
              fisLinkleri={fisLinkleri}
              doldur="lg"
            />
          </div>
        </div>

        <div className="contents lg:col-span-2 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6 xl:col-span-1 xl:flex xl:flex-col xl:items-stretch">
          <div className="order-4 lg:order-none">
            <DuzenliOdemeler
              grupId={grup.id}
              kurallar={kurallar}
              kisiler={kisiler}
              isimler={Object.fromEntries(isimler)}
              benimId={user.id}
            />
          </div>
          <div className={`order-6 lg:order-none ${DOLDURUCU_SARMAL.xl}`}>
            <DegisiklikGecmisi
              kayitlar={gecmis ?? []}
              isimler={isimler}
              benimId={user.id}
              doldur="xl"
            />
          </div>
        </div>
      </div>
    </main>
  );
}
