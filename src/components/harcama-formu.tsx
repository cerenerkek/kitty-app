"use client";

import { useActionState, useRef, useState } from "react";
import {
  harcamaDuzenle,
  harcamaEkle,
  type HarcamaDegerleri,
} from "@/app/harcamalar/actions";
import Link from "next/link";
import { Camera, ImagePlus, Repeat, X } from "lucide-react";
import { bolmeTuruMu } from "@/lib/bolusme";
import { kurusaCevir } from "@/lib/para";
import { BolusmeAlani } from "@/components/bolusme-alani";
import { Secici } from "@/components/secici";
import { kategoriSecenekleri } from "@/components/kategori-simgesi";
import { FIS_EN_BUYUK_BOYUT, fisTuruGecerli } from "@/lib/gorsel";
import { fisiKucult } from "@/lib/gorsel-tarayici";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Kisi = { id: string; ad: string };

export function HarcamaFormu({
  grupId,
  kisiler,
  benimId,
  bugun,
  duzenlenen,
  taslak,
  mevcutFisVar = false,
}: {
  grupId: string;
  kisiler: Kisi[];
  benimId: string;
  bugun: string;
  duzenlenen?: HarcamaDegerleri & { id: string };
  taslak?: HarcamaDegerleri;
  mevcutFisVar?: boolean;
}) {
  const [durum, formAction, bekliyor] = useActionState(
    duzenlenen ? harcamaDuzenle : harcamaEkle,
    undefined,
  );

  const d = durum?.degerler ?? duzenlenen ?? taslak;

  const [tutarMetni, setTutarMetni] = useState(d?.tutar ?? "");
  const [surum, setSurum] = useState(0);
  const [sonDurum, setSonDurum] = useState(durum);
  if (durum !== sonDurum) {
    setSonDurum(durum);
    setSurum((s) => s + 1);
    setTutarMetni(durum?.degerler?.tutar ?? (duzenlenen ? tutarMetni : ""));
  }

  const [kucultuluyor, setKucultuluyor] = useState(false);
  const [onizleme, setOnizleme] = useState<string | null>(null);
  const [fisHata, setFisHata] = useState<string | null>(null);
  const [dosyaAdi, setDosyaAdi] = useState<string | null>(null);
  const [surukleniyor, setSurukleniyor] = useState(false);
  const fisGirdisi = useRef<HTMLInputElement>(null);

  function fisiKaldir() {
    if (fisGirdisi.current) fisGirdisi.current.value = "";
    setOnizleme(null);
    setDosyaAdi(null);
    setFisHata(null);
  }

  async function fisSecildi(input: HTMLInputElement, dosya: File | undefined) {
    setFisHata(null);
    setOnizleme(null);
    setDosyaAdi(null);
    if (!dosya) return;
    setDosyaAdi(dosya.name);
    if (!input.files?.length || input.files[0] !== dosya) {
      const aktarim = new DataTransfer();
      aktarim.items.add(dosya);
      input.files = aktarim.files;
    }

    setKucultuluyor(true);
    try {
      const kucuk = await fisiKucult(dosya);
      const aktarim = new DataTransfer();
      aktarim.items.add(kucuk);
      input.files = aktarim.files;
      setOnizleme(URL.createObjectURL(kucuk));
    } catch {
      if (
        fisTuruGecerli(dosya.type) &&
        dosya.size <= FIS_EN_BUYUK_BOYUT - 100 * 1024
      ) {
        setOnizleme(URL.createObjectURL(dosya));
      } else {
        input.value = "";
        setDosyaAdi(null);
        setFisHata(
          "Bu fotoğraf kullanılamadı. Başka bir fotoğraf (JPEG/PNG) seç.",
        );
      }
    } finally {
      setKucultuluyor(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          {d?.duzenliId && <Repeat className="size-4 text-marka" aria-hidden />}
          {duzenlenen
            ? "Harcamayı düzenle"
            : d?.duzenliId
              ? "Bu ayın tutarını gir"
              : "Harcama ekle"}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form
          action={formAction}
          onReset={() => {
            setOnizleme(null);
            setFisHata(null);
            setDosyaAdi(null);
          }}
          className="flex flex-col gap-4"
        >
          <input type="hidden" name="grupId" value={grupId} />
          {duzenlenen && (
            <input type="hidden" name="harcamaId" value={duzenlenen.id} />
          )}
          {!duzenlenen && d?.duzenliId && (
            <input type="hidden" name="duzenliId" value={d.duzenliId} />
          )}

          <div className="grid grid-cols-[1fr_8rem] gap-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="aciklama">Açıklama</Label>
              <Input
                id="aciklama"
                name="aciklama"
                placeholder="Ör. Market"
                defaultValue={d?.aciklama}
                maxLength={80}
                autoComplete="off"
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="tutar">Tutar (₺)</Label>
              <Input
                id="tutar"
                name="tutar"
                inputMode="decimal"
                placeholder="0,00"
                value={tutarMetni}
                onChange={(e) => setTutarMetni(e.currentTarget.value)}
                autoFocus={Boolean(taslak) && !durum}
                autoComplete="off"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="kategori">Kategori</Label>
              <Secici
                key={`kategori-${surum}`}
                id="kategori"
                name="kategori"
                secenekler={kategoriSecenekleri()}
                varsayilan={d?.kategori ?? "market"}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="tarih">Tarih</Label>
              <Input
                id="tarih"
                name="tarih"
                type="date"
                defaultValue={d?.tarih ?? bugun}
                max={bugun}
                required
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="odeyen">Kim ödedi?</Label>
            <Secici
              key={`odeyen-${surum}`}
              id="odeyen"
              name="odeyen"
              secenekler={kisiler.map((k) => ({
                deger: k.id,
                etiket: k.id === benimId ? `${k.ad} (sen)` : k.ad,
              }))}
              varsayilan={d?.odeyen ?? benimId}
            />
          </div>

          <BolusmeAlani
            key={surum}
            kisiler={kisiler}
            benimId={benimId}
            tutarKurus={kurusaCevir(tutarMetni)}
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

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">
              {mevcutFisVar ? "Fişi değiştir" : "Fiş fotoğrafı"}{" "}
              <span className="font-normal text-muted-foreground">
                (isteğe bağlı)
              </span>
            </span>
            <label
              htmlFor="fis"
              data-secili={dosyaAdi ? "" : undefined}
              data-surukleniyor={surukleniyor ? "" : undefined}
              onDragOver={(e) => {
                e.preventDefault();
                setSurukleniyor(true);
              }}
              onDragLeave={() => setSurukleniyor(false)}
              onDrop={(e) => {
                e.preventDefault();
                setSurukleniyor(false);
                const dosya = e.dataTransfer.files[0];
                if (fisGirdisi.current && dosya) {
                  void fisSecildi(fisGirdisi.current, dosya);
                }
              }}
              className="group/fis flex cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed border-input p-3 transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/40 hover:border-ring/70 hover:bg-vurgu/60 data-secili:border-solid data-secili:border-vurgu-kenar data-secili:bg-vurgu data-surukleniyor:border-ring data-surukleniyor:bg-vurgu"
            >
              <input
                ref={fisGirdisi}
                id="fis"
                name="fis"
                type="file"
                accept="image/*"
                onChange={(e) =>
                  fisSecildi(e.currentTarget, e.currentTarget.files?.[0])
                }
                className="sr-only"
              />
              {onizleme ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={onizleme}
                  alt="Seçilen fişin önizlemesi"
                  className="size-14 shrink-0 rounded-xl border object-cover"
                />
              ) : (
                <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground transition-colors group-hover/fis:bg-primary group-hover/fis:text-primary-foreground group-data-secili/fis:bg-primary group-data-secili/fis:text-primary-foreground">
                  {kucultuluyor ? (
                    <Camera className="size-5 animate-pulse" aria-hidden />
                  ) : (
                    <ImagePlus className="size-5" aria-hidden />
                  )}
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-foreground group-data-secili/fis:text-vurgu-yazi">
                  {kucultuluyor
                    ? "Fotoğraf küçültülüyor…"
                    : (dosyaAdi ?? "Fotoğraf seç ya da buraya sürükle")}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {dosyaAdi
                    ? "Değiştirmek için tıkla"
                    : "JPEG, PNG ya da WebP · otomatik küçültülür"}
                </span>
              </span>
              {dosyaAdi && !kucultuluyor && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    fisiKaldir();
                  }}
                  aria-label="Seçilen fişi kaldır"
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-background hover:text-destructive"
                >
                  <X className="size-4" aria-hidden />
                </button>
              )}
            </label>
            {fisHata && (
              <p role="alert" className="text-xs text-destructive">
                {fisHata}
              </p>
            )}
          </div>

          {durum?.hata && (
            <p role="alert" className="text-sm text-destructive">
              {durum.hata}
            </p>
          )}
          {durum?.basarili && !duzenlenen && (
            <p role="status" className="text-sm text-marka">
              Harcama eklendi ✓
            </p>
          )}
          {durum?.uyari && (
            <p role="alert" className="text-sm text-uyari">
              {durum.uyari}
            </p>
          )}

          {taslak && (
            <Link
              href={`/gruplar/${grupId}`}
              className="-mb-2 text-center text-sm text-muted-foreground hover:text-foreground"
            >
              Vazgeç, normal harcama ekle
            </Link>
          )}
          <Button type="submit" size="lg" disabled={bekliyor || kucultuluyor}>
            {duzenlenen
              ? bekliyor
                ? "Kaydediliyor..."
                : "Değişiklikleri kaydet"
              : bekliyor
                ? "Ekleniyor..."
                : "Harcamayı ekle"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
