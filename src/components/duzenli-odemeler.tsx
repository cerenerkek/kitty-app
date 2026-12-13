"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { Pause, Pencil, Play, Plus, Repeat, Trash2 } from "lucide-react";
import {
  duzenliDurumu,
  duzenliKaydet,
  duzenliSil,
  type DuzenliDegerleri,
} from "@/app/harcamalar/duzenli-actions";
import { BOLME_ADLARI, type BolmeTuru, bolmeTuruMu } from "@/lib/bolusme";
import { KATEGORILER } from "@/lib/kategoriler";
import { formatTL, kurusaCevir, kurusuMetneCevir } from "@/lib/para";
import { formatGun } from "@/lib/tarih";
import { BolusmeAlani } from "@/components/bolusme-alani";
import { KategoriSimgesi } from "@/components/kategori-simgesi";
import { OnayPenceresi } from "@/components/onay-penceresi";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Kisi = { id: string; ad: string };

export type DuzenliKural = {
  id: string;
  aciklama: string;
  tutarKurus: number | null;
  odeyenId: string;
  kategori: string;
  bolmeTuru: BolmeTuru;
  paylar: { kisi: string; deger?: number }[];
  gun: number;
  aktif: boolean;
  durmaNedeni: string | null;
  sonraki: string;
  bekliyor: boolean;
  degistirebilir: boolean;
};

const SECIM_STILI =
  "h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm";

const KUCUK_DUGME =
  "inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition hover:bg-accent hover:text-foreground disabled:opacity-50";

export function DuzenliOdemeler({
  grupId,
  kurallar,
  kisiler,
  isimler,
  benimId,
}: {
  grupId: string;
  kurallar: DuzenliKural[];
  kisiler: Kisi[];
  isimler: Record<string, string>;
  benimId: string;
}) {
  const [acikForm, setAcikForm] = useState<"yeni" | string | null>(null);
  const ad = (id: string) =>
    id === benimId ? "Sen" : (isimler[id] ?? "Eski üye");

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Repeat className="size-4 text-marka" aria-hidden />
          Düzenli ödemeler
        </CardTitle>
        {acikForm === null && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setAcikForm("yeni")}
          >
            <Plus aria-hidden />
            Ekle
          </Button>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {acikForm === "yeni" && (
          <DuzenliFormu
            grupId={grupId}
            kisiler={kisiler}
            benimId={benimId}
            onKapat={() => setAcikForm(null)}
          />
        )}

        {kurallar.length === 0 && acikForm === null ? (
          <p className="text-sm text-muted-foreground">
            Kira, aidat ya da abonelik gibi her ay tekrar eden ödemeleri bir kez
            tanımla. Günü gelince harcama olarak kendiliğinden eklenir.
          </p>
        ) : (
          <ul className="flex flex-col divide-y">
            {kurallar.map((k) =>
              acikForm === k.id ? (
                <li key={k.id} className="py-3 first:pt-0">
                  <DuzenliFormu
                    grupId={grupId}
                    kisiler={kisiler}
                    benimId={benimId}
                    kural={k}
                    onKapat={() => setAcikForm(null)}
                  />
                </li>
              ) : (
                <KuralSatiri
                  key={k.id}
                  grupId={grupId}
                  kural={k}
                  ad={ad}
                  onDuzenle={() => setAcikForm(k.id)}
                />
              ),
            )}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function KuralSatiri({
  grupId,
  kural: k,
  ad,
  onDuzenle,
}: {
  grupId: string;
  kural: DuzenliKural;
  ad: (id: string) => string;
  onDuzenle: () => void;
}) {
  const [bekliyor, baslat] = useTransition();
  const [hata, setHata] = useState<string | null>(null);
  const [silSor, setSilSor] = useState(false);

  function calistir(is: () => Promise<{ hata: string } | { basarili: true }>) {
    baslat(async () => {
      const sonuc = await is();
      if ("hata" in sonuc) setHata(sonuc.hata);
    });
  }

  return (
    <li
      className={`flex items-start gap-3 py-3 text-sm first:pt-0 last:pb-0 ${
        k.aktif ? "" : "opacity-70"
      }`}
    >
      <KategoriSimgesi kod={k.kategori} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline justify-between gap-x-2">
          <span className="truncate font-medium">{k.aciklama}</span>
          <span className="tabular-nums">
            {k.tutarKurus === null ? (
              <span className="text-muted-foreground">Tutar değişken</span>
            ) : (
              formatTL(k.tutarKurus)
            )}
          </span>
        </p>
        <p className="text-xs text-muted-foreground">
          Her ayın {k.gun}&apos;i · {ad(k.odeyenId)} öder ·{" "}
          {BOLME_ADLARI[k.bolmeTuru]}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
          {!k.aktif ? (
            <span className="rounded-full bg-muted px-2 py-0.5 font-medium text-muted-foreground">
              Durduruldu{k.durmaNedeni ? `: ${k.durmaNedeni}` : ""}
            </span>
          ) : k.bekliyor ? (
            <Link
              href={`/gruplar/${grupId}?duzenli=${k.id}#harcama-ekle`}
              className="rounded-full bg-vurgu px-2 py-0.5 font-medium text-vurgu-yazi ring-1 ring-vurgu-kenar"
            >
              Bu ay girilmedi · Tutarı gir
            </Link>
          ) : (
            <span className="text-muted-foreground">
              Sonraki: {formatGun(k.sonraki)}
            </span>
          )}
        </div>
      </div>

      {k.degistirebilir && (
        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={onDuzenle}
            disabled={bekliyor}
            title="Düzenle"
            aria-label={`${k.aciklama} düzenle`}
            className={KUCUK_DUGME}
          >
            <Pencil className="size-3.5" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => calistir(() => duzenliDurumu(k.id, !k.aktif))}
            disabled={bekliyor}
            title={k.aktif ? "Durdur" : "Devam ettir"}
            aria-label={`${k.aciklama} ${k.aktif ? "durdur" : "devam ettir"}`}
            className={KUCUK_DUGME}
          >
            {k.aktif ? (
              <Pause className="size-3.5" aria-hidden />
            ) : (
              <Play className="size-3.5" aria-hidden />
            )}
          </button>
          <button
            type="button"
            onClick={() => setSilSor(true)}
            disabled={bekliyor}
            title="Sil"
            aria-label={`${k.aciklama} sil`}
            className={`${KUCUK_DUGME} hover:text-destructive`}
          >
            <Trash2 className="size-3.5" aria-hidden />
          </button>
        </div>
      )}

      <OnayPenceresi
        acik={silSor}
        baslik={`"${k.aciklama}" silinsin mi?`}
        onayEtiketi="Sil"
        tehlikeli
        onVazgec={() => setSilSor(false)}
        onOnayla={() => {
          setSilSor(false);
          calistir(() => duzenliSil(k.id));
        }}
      >
        <p>
          Bundan sonra eklenmez. Daha önce eklenmiş harcamalar olduğu gibi
          kalır.
        </p>
      </OnayPenceresi>

      <OnayPenceresi
        acik={hata !== null}
        baslik="İşlem yapılamadı"
        bilgi
        onVazgec={() => setHata(null)}
      >
        <p>{hata}</p>
      </OnayPenceresi>
    </li>
  );
}

function DuzenliFormu({
  grupId,
  kisiler,
  benimId,
  kural,
  onKapat,
}: {
  grupId: string;
  kisiler: Kisi[];
  benimId: string;
  kural?: DuzenliKural;
  onKapat: () => void;
}) {
  const [durum, formAction, bekliyor] = useActionState(
    async (onceki: Parameters<typeof duzenliKaydet>[0], veri: FormData) => {
      const sonuc = await duzenliKaydet(onceki, veri);
      if (sonuc?.basarili) onKapat();
      return sonuc;
    },
    undefined,
  );

  const ilk: DuzenliDegerleri | undefined = kural && {
    aciklama: kural.aciklama,
    tutar: kural.tutarKurus === null ? "" : kurusuMetneCevir(kural.tutarKurus),
    tutarDegisken: kural.tutarKurus === null,
    kategori: kural.kategori,
    gun: String(kural.gun),
    odeyen: kural.odeyenId,
    bolmeTuru: kural.bolmeTuru,
    bolunenler: kural.paylar.map((p) => p.kisi),
    payDegerleri: Object.fromEntries(
      kural.paylar.map((p) => [
        p.kisi,
        kural.bolmeTuru === "tutar"
          ? kurusuMetneCevir(p.deger ?? 0)
          : String(p.deger ?? 1),
      ]),
    ),
  };
  const d = durum?.degerler ?? ilk;

  const [tutarMetni, setTutarMetni] = useState(d?.tutar ?? "");
  const [degisken, setDegisken] = useState(d?.tutarDegisken ?? false);
  const [surum, setSurum] = useState(0);
  const [sonDurum, setSonDurum] = useState(durum);
  if (durum !== sonDurum) {
    setSonDurum(durum);
    setSurum((s) => s + 1);
  }

  return (
    <form
      action={formAction}
      className="flex flex-col gap-3 rounded-lg border bg-muted/30 p-3"
    >
      <input type="hidden" name="grupId" value={grupId} />
      {kural && <input type="hidden" name="duzenliId" value={kural.id} />}

      <div className="grid grid-cols-[1fr_8rem] gap-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`d-aciklama-${kural?.id ?? "yeni"}`}>Açıklama</Label>
          <Input
            id={`d-aciklama-${kural?.id ?? "yeni"}`}
            name="aciklama"
            placeholder="Ör. Kira"
            defaultValue={d?.aciklama}
            maxLength={80}
            autoComplete="off"
            autoFocus
            required
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`d-tutar-${kural?.id ?? "yeni"}`}>Tutar (₺)</Label>
          <Input
            id={`d-tutar-${kural?.id ?? "yeni"}`}
            name="tutar"
            inputMode="decimal"
            placeholder={degisken ? "Her ay" : "0,00"}
            value={degisken ? "" : tutarMetni}
            onChange={(e) => setTutarMetni(e.currentTarget.value)}
            disabled={degisken}
            autoComplete="off"
            required={!degisken}
          />
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="tutarDegisken"
          checked={degisken}
          onChange={(e) => setDegisken(e.currentTarget.checked)}
          className="size-4 accent-primary"
        />
        Tutar her ay değişir (fatura gibi). Günü gelince hatırlatılır.
      </label>

      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`d-kategori-${kural?.id ?? "yeni"}`}>Kategori</Label>
          <select
            id={`d-kategori-${kural?.id ?? "yeni"}`}
            name="kategori"
            defaultValue={d?.kategori ?? "kira"}
            className={SECIM_STILI}
          >
            {KATEGORILER.map((k) => (
              <option key={k.kod} value={k.kod}>
                {k.ad}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`d-gun-${kural?.id ?? "yeni"}`}>Her ayın</Label>
          <select
            id={`d-gun-${kural?.id ?? "yeni"}`}
            name="gun"
            defaultValue={d?.gun ?? "1"}
            className={SECIM_STILI}
          >
            {Array.from({ length: 28 }, (_, i) => i + 1).map((g) => (
              <option key={g} value={g}>
                {g}. günü
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`d-odeyen-${kural?.id ?? "yeni"}`}>Kim ödüyor?</Label>
        <select
          id={`d-odeyen-${kural?.id ?? "yeni"}`}
          name="odeyen"
          defaultValue={d?.odeyen ?? benimId}
          className={SECIM_STILI}
        >
          {kisiler.map((k) => (
            <option key={k.id} value={k.id}>
              {k.ad}
              {k.id === benimId ? " (sen)" : ""}
            </option>
          ))}
        </select>
      </div>

      <BolusmeAlani
        key={surum}
        kisiler={kisiler}
        benimId={benimId}
        tutarKurus={degisken ? null : kurusaCevir(tutarMetni)}
        tutarDegisken={degisken}
        baslangic={
          d && bolmeTuruMu(d.bolmeTuru)
            ? {
                tur: d.bolmeTuru,
                bolunenler: d.bolunenler,
                degerler: d.payDegerleri,
              }
            : undefined
        }
      />

      {durum?.hata && (
        <p role="alert" className="text-sm text-destructive">
          {durum.hata}
        </p>
      )}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onKapat}>
          Vazgeç
        </Button>
        <Button type="submit" disabled={bekliyor}>
          {bekliyor ? "Kaydediliyor…" : kural ? "Kaydet" : "Ekle"}
        </Button>
      </div>
    </form>
  );
}
