import { kurusaCevir } from "./para";

export const BOLME_TURLERI = ["esit", "tutar", "oran"] as const;
export type BolmeTuru = (typeof BOLME_TURLERI)[number];

export const BOLME_ADLARI: Record<BolmeTuru, string> = {
  esit: "Eşit",
  tutar: "Tutarla",
  oran: "Oranla",
};

export type Pay = { kisi: string; deger?: number };

export function bolmeTuruMu(deger: string): deger is BolmeTuru {
  return (BOLME_TURLERI as readonly string[]).includes(deger);
}

export function oranlaBol(toplam: number, oranlar: number[]): number[] {
  const agirlik = oranlar.reduce((a, b) => a + b, 0);
  if (agirlik <= 0) return oranlar.map(() => 0);
  const taban = oranlar.map((o) => Math.floor((toplam * o) / agirlik));
  let kalan = toplam - taban.reduce((a, b) => a + b, 0);
  const sira = oranlar
    .map((o, i) => ({ i, artik: (toplam * o) % agirlik }))
    .sort((a, b) => b.artik - a.artik || a.i - b.i);
  for (const { i } of sira) {
    if (kalan <= 0) break;
    taban[i] += 1;
    kalan -= 1;
  }
  return taban;
}

export function kalaniDagit(mevcut: number[], toplam: number): number[] | null {
  const dagitilan = mevcut.reduce((a, b) => a + b, 0);
  const kalan = toplam - dagitilan;
  if (mevcut.length === 0 || kalan <= 0) return null;
  const ekler = oranlaBol(
    kalan,
    mevcut.map(() => 1),
  );
  return mevcut.map((m, i) => m + ekler[i]);
}

export type PayOkumaSonucu = { paylar: Pay[] } | { hata: string };

export function paylariOku(
  tur: BolmeTuru,
  kisiler: string[],
  degerler: Record<string, string>,
  tutarKurus: number | null,
  ad: (kisi: string) => string = () => "Bir kişi",
): PayOkumaSonucu {
  if (kisiler.length === 0) return { hata: "En az bir kişi seç" };

  if (tur === "esit") return { paylar: kisiler.map((kisi) => ({ kisi })) };

  if (tur === "oran") {
    const paylar: Pay[] = [];
    for (const kisi of kisiler) {
      const metin = (degerler[kisi] ?? "").trim();
      const oran = /^\d{1,3}$/.test(metin) ? Number(metin) : NaN;
      if (!(oran >= 1 && oran <= 100)) {
        return { hata: `${ad(kisi)} için 1 ile 100 arasında bir oran gir` };
      }
      paylar.push({ kisi, deger: oran });
    }
    return { paylar };
  }

  if (tutarKurus === null) {
    return { hata: "Tutarı değişen ödemede kişi başı tutar girilemez" };
  }
  const paylar: Pay[] = [];
  for (const kisi of kisiler) {
    const metin = (degerler[kisi] ?? "").trim();
    const kurus = metin === "" ? 0 : kurusaCevir(metin);
    if (kurus === null)
      return { hata: `${ad(kisi)} için geçerli bir tutar gir` };
    if (kurus > 0) paylar.push({ kisi, deger: kurus });
  }
  const toplam = paylar.reduce((a, p) => a + (p.deger ?? 0), 0);
  if (toplam !== tutarKurus) {
    return {
      hata: "Kişilerin payları toplamı harcama tutarına eşit olmalı",
    };
  }
  return { paylar };
}
