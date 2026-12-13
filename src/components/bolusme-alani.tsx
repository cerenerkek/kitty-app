"use client";

import { useState } from "react";
import {
  BOLME_ADLARI,
  BOLME_TURLERI,
  type BolmeTuru,
  kalaniDagit,
  oranlaBol,
} from "@/lib/bolusme";
import { formatTL, kurusaCevir, kurusuMetneCevir } from "@/lib/para";

type Kisi = { id: string; ad: string };

export type BolusmeBaslangici = {
  tur: BolmeTuru;
  bolunenler: string[];
  degerler: Record<string, string>;
};

const KUCUK_GIRIS =
  "h-8 rounded-lg border border-input bg-transparent px-2 text-right text-base tabular-nums outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-40 md:text-sm";

export function BolusmeAlani({
  kisiler,
  benimId,
  tutarKurus,
  baslangic,
  tutarDegisken = false,
}: {
  kisiler: Kisi[];
  benimId: string;
  tutarKurus: number | null;
  baslangic?: BolusmeBaslangici;
  tutarDegisken?: boolean;
}) {
  const [tur, setTur] = useState<BolmeTuru>(baslangic?.tur ?? "esit");
  const [secili, setSecili] = useState<Set<string>>(
    () => new Set(baslangic?.bolunenler ?? kisiler.map((k) => k.id)),
  );
  const [tutarlar, setTutarlar] = useState<Record<string, string>>(() =>
    baslangic?.tur === "tutar" ? baslangic.degerler : {},
  );
  const [oranlar, setOranlar] = useState<Record<string, string>>(() =>
    baslangic?.tur === "oran" ? baslangic.degerler : {},
  );

  const turler = BOLME_TURLERI.filter((t) => !(tutarDegisken && t === "tutar"));
  const etkinTur: BolmeTuru = tutarDegisken && tur === "tutar" ? "esit" : tur;
  const seciliKisiler = kisiler.filter((k) => secili.has(k.id));

  function sec(id: string, secilsin: boolean) {
    setSecili((once) => {
      const yeni = new Set(once);
      if (secilsin) yeni.add(id);
      else yeni.delete(id);
      return yeni;
    });
  }

  const kurusOku = (id: string) => kurusaCevir(tutarlar[id] ?? "") ?? 0;
  const dagitilan = seciliKisiler.reduce((t, k) => t + kurusOku(k.id), 0);
  const kalan = tutarKurus === null ? null : tutarKurus - dagitilan;

  function kalaniBol() {
    if (tutarKurus === null) return;
    const yeni = kalaniDagit(
      seciliKisiler.map((k) => kurusOku(k.id)),
      tutarKurus,
    );
    if (!yeni) return;
    setTutarlar((once) => {
      const sonuc = { ...once };
      seciliKisiler.forEach((k, i) => {
        sonuc[k.id] = kurusuMetneCevir(yeni[i]);
      });
      return sonuc;
    });
  }

  const oranDegeri = (id: string) => oranlar[id] ?? "1";
  const oranSayilari = seciliKisiler.map((k) => {
    const o = Number(oranDegeri(k.id));
    return Number.isInteger(o) && o >= 1 && o <= 100 ? o : 0;
  });
  const onizleme =
    tutarKurus !== null && etkinTur !== "tutar"
      ? oranlaBol(
          tutarKurus,
          etkinTur === "esit" ? seciliKisiler.map(() => 1) : oranSayilari,
        )
      : null;
  const onizlemeHaritasi = new Map(
    seciliKisiler.map((k, i) => [k.id, onizleme?.[i]]),
  );

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 text-sm font-medium">Nasıl bölünsün?</legend>
      <input type="hidden" name="bolmeTuru" value={etkinTur} />

      <div
        role="radiogroup"
        aria-label="Bölüşme yöntemi"
        onKeyDown={(e) => {
          const yon =
            e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
          if (!yon) return;
          e.preventDefault();
          const i = turler.indexOf(etkinTur);
          const yeniTur = turler[(i + yon + turler.length) % turler.length];
          setTur(yeniTur);
          e.currentTarget
            .querySelector<HTMLElement>(`[data-tur="${yeniTur}"]`)
            ?.focus();
        }}
        className="relative grid h-10 rounded-full bg-muted p-1 text-sm ring-1 ring-foreground/5 ring-inset"
        style={{ gridTemplateColumns: `repeat(${turler.length}, 1fr)` }}
      >
        <span
          aria-hidden
          className="absolute inset-y-1 left-1 rounded-full bg-primary shadow-md shadow-primary/25 transition-transform duration-300 ease-out"
          style={{
            width: `calc((100% - 0.5rem) / ${turler.length})`,
            transform: `translateX(${turler.indexOf(etkinTur) * 100}%)`,
          }}
        />
        {turler.map((t) => {
          const secili = etkinTur === t;
          return (
            <button
              key={t}
              data-tur={t}
              type="button"
              role="radio"
              aria-checked={secili}
              tabIndex={secili ? 0 : -1}
              onClick={() => setTur(t)}
              className={`relative z-10 rounded-full px-2 font-medium transition-colors duration-300 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${
                secili
                  ? "text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {BOLME_ADLARI[t]}
            </button>
          );
        })}
      </div>

      <p className="text-xs text-muted-foreground">
        {etkinTur === "esit"
          ? "Seçilenler arasında eşit bölünür."
          : etkinTur === "tutar"
            ? 'Herkesin payını yaz. Ortak kısım için "Kalanı eşit böl"e bas.'
            : "Ör. büyük oda 2, küçük odalar 1. Tutar bu oranlara göre bölünür."}
      </p>

      <div className="flex justify-end gap-1">
        <button
          type="button"
          onClick={() => setSecili(new Set(kisiler.map((k) => k.id)))}
          className="rounded-full border px-2.5 py-0.5 text-xs transition hover:border-ring/60 hover:bg-vurgu hover:text-vurgu-yazi"
        >
          Herkes
        </button>
        <button
          type="button"
          onClick={() => setSecili(new Set())}
          className="rounded-full border px-2.5 py-0.5 text-xs transition hover:border-ring/60 hover:bg-vurgu hover:text-vurgu-yazi"
        >
          Temizle
        </button>
      </div>

      <ul className="flex flex-col gap-1.5">
        {kisiler.map((k) => {
          const dahil = secili.has(k.id);
          const tahmini = onizlemeHaritasi.get(k.id);
          return (
            <li key={k.id} className="flex items-center gap-2 text-sm">
              <label className="flex min-w-0 flex-1 items-center gap-2">
                <input
                  type="checkbox"
                  name="bolunenler"
                  value={k.id}
                  checked={dahil}
                  onChange={(e) => sec(k.id, e.currentTarget.checked)}
                  className="size-4 shrink-0 accent-primary"
                />
                <span className="truncate">
                  {k.ad}
                  {k.id === benimId && (
                    <span className="text-muted-foreground"> (sen)</span>
                  )}
                </span>
              </label>

              {etkinTur === "tutar" && (
                <input
                  name={`tutar_${k.id}`}
                  aria-label={`${k.ad} payı (₺)`}
                  inputMode="decimal"
                  placeholder="0,00"
                  autoComplete="off"
                  disabled={!dahil}
                  value={tutarlar[k.id] ?? ""}
                  onChange={(e) => {
                    const deger = e.currentTarget.value;
                    setTutarlar((o) => ({ ...o, [k.id]: deger }));
                  }}
                  className={`${KUCUK_GIRIS} w-24`}
                />
              )}

              {etkinTur === "oran" && (
                <input
                  name={`oran_${k.id}`}
                  aria-label={`${k.ad} oranı`}
                  type="number"
                  min={1}
                  max={100}
                  step={1}
                  disabled={!dahil}
                  value={oranDegeri(k.id)}
                  onChange={(e) => {
                    const deger = e.currentTarget.value;
                    setOranlar((o) => ({ ...o, [k.id]: deger }));
                  }}
                  className={`${KUCUK_GIRIS} w-16`}
                />
              )}

              {etkinTur !== "tutar" && dahil && tahmini !== undefined && (
                <span className="w-20 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                  {formatTL(tahmini)}
                </span>
              )}
            </li>
          );
        })}
      </ul>

      {etkinTur === "tutar" && kalan !== null && (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-muted/60 px-3 py-2 text-xs">
          <span aria-live="polite" className="tabular-nums">
            Dağıtılan {formatTL(dagitilan)} / {formatTL(tutarKurus ?? 0)}
            {kalan === 0 ? (
              <span className="ml-1 font-medium text-marka">· Tamam ✓</span>
            ) : kalan > 0 ? (
              <span className="ml-1 font-medium text-uyari">
                · {formatTL(kalan)} kaldı
              </span>
            ) : (
              <span className="ml-1 font-medium text-destructive">
                · {formatTL(-kalan)} fazla
              </span>
            )}
          </span>
          {kalan > 0 && seciliKisiler.length > 0 && (
            <button
              type="button"
              onClick={kalaniBol}
              className="shrink-0 rounded-md border bg-background px-2 py-0.5"
            >
              Kalanı eşit böl
            </button>
          )}
        </div>
      )}
      {etkinTur === "tutar" && tutarKurus === null && (
        <p className="text-xs text-muted-foreground">
          Önce yukarıya toplam tutarı yaz.
        </p>
      )}
    </fieldset>
  );
}
