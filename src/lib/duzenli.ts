export type Takvim = {
  gun: number;
  baslangic: string;
  islendiMi: (donem: string) => boolean;
};

export function donemi(tarih: string): string {
  return `${tarih.slice(0, 7)}-01`;
}

export function vadesi(donem: string, gun: number): string {
  return `${donem.slice(0, 8)}${String(gun).padStart(2, "0")}`;
}

export function ayEkle(donem: string, ay: number): string {
  const [yil, a] = donem.split("-").map(Number);
  const toplam = yil * 12 + (a - 1) + ay;
  const yeniYil = Math.floor(toplam / 12);
  const yeniAy = (toplam % 12) + 1;
  return `${yeniYil}-${String(yeniAy).padStart(2, "0")}-01`;
}

export function sonrakiTarih(t: Takvim, bugun: string): string {
  const buDonem = donemi(bugun);
  let donem = t.baslangic > buDonem ? t.baslangic : buDonem;
  if (
    donem === buDonem &&
    (vadesi(donem, t.gun) < bugun || t.islendiMi(donem))
  ) {
    donem = ayEkle(donem, 1);
  }
  return vadesi(donem, t.gun);
}

export function buAyBekliyor(t: Takvim, bugun: string): boolean {
  const buDonem = donemi(bugun);
  return (
    buDonem >= t.baslangic &&
    vadesi(buDonem, t.gun) <= bugun &&
    !t.islendiMi(buDonem)
  );
}
