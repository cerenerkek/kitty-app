"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { kurusaCevir } from "@/lib/para";
import { KATEGORI_KODLARI } from "@/lib/kategoriler";
import { BOLME_TURLERI, paylariOku } from "@/lib/bolusme";

export type DuzenliDegerleri = {
  aciklama: string;
  tutar: string;
  tutarDegisken: boolean;
  kategori: string;
  gun: string;
  odeyen: string;
  bolmeTuru: string;
  bolunenler: string[];
  payDegerleri: Record<string, string>;
};

export type DuzenliFormDurumu =
  | { hata?: string; basarili?: boolean; degerler?: DuzenliDegerleri }
  | undefined;

const duzenliSemasi = z.object({
  grupId: z.uuid("Geçersiz grup."),
  duzenliId: z.uuid().nullable(),
  aciklama: z
    .string()
    .trim()
    .min(1, "Açıklama yaz (ör. Kira)")
    .max(80, "Açıklama en fazla 80 karakter olabilir"),
  tutarKurus: z
    .number({ error: "Geçerli bir tutar gir (ör. 15000)" })
    .int()
    .min(1, "Tutar 0'dan büyük olmalı")
    .max(100_000_000, "Tutar en fazla 1.000.000 ₺ olabilir")
    .nullable(),
  odeyenId: z.uuid("Kimin ödeyeceğini seç"),
  kategori: z.enum(KATEGORI_KODLARI, { error: "Kategori seç" }),
  gun: z.coerce
    .number()
    .int()
    .min(1, "Gün 1 ile 28 arasında olmalı")
    .max(28, "Gün 1 ile 28 arasında olmalı"),
  bolmeTuru: z.enum(BOLME_TURLERI, { error: "Bölüşme yöntemi seç" }),
  bolunenler: z.array(z.uuid()).min(1, "En az bir kişi seç"),
});

function hataMesaji(
  error: { code?: string; message: string },
  varsayilan: string,
) {
  switch (error.code) {
    case "28000":
      return "Oturumun sona ermiş, tekrar giriş yap.";
    case "42501":
      return "Bunu sadece ekleyen kişi ya da grup yöneticisi değiştirebilir.";
    case "P0002":
      return "Düzenli ödeme bulunamadı. Sayfayı yenile.";
    case "22023":
      return error.message;
    default:
      return varsayilan;
  }
}

export async function duzenliKaydet(
  _onceki: DuzenliFormDurumu,
  formData: FormData,
): Promise<DuzenliFormDurumu> {
  const bolmeTuru = String(formData.get("bolmeTuru") ?? "esit");
  const bolunenler = formData.getAll("bolunenler").map(String);
  const tutarDegisken = formData.get("tutarDegisken") === "on";
  const degerler: DuzenliDegerleri = {
    aciklama: String(formData.get("aciklama") ?? ""),
    tutar: tutarDegisken ? "" : String(formData.get("tutar") ?? ""),
    tutarDegisken,
    kategori: String(formData.get("kategori") ?? ""),
    gun: String(formData.get("gun") ?? ""),
    odeyen: String(formData.get("odeyen") ?? ""),
    bolmeTuru,
    bolunenler,
    payDegerleri: Object.fromEntries(
      bolunenler.map((kisi) => [
        kisi,
        String(formData.get(`${bolmeTuru}_${kisi}`) ?? ""),
      ]),
    ),
  };

  const sonuc = duzenliSemasi.safeParse({
    grupId: String(formData.get("grupId") ?? ""),
    duzenliId: String(formData.get("duzenliId") ?? "") || null,
    aciklama: degerler.aciklama,
    tutarKurus: tutarDegisken ? null : kurusaCevir(degerler.tutar),
    odeyenId: degerler.odeyen,
    kategori: degerler.kategori,
    gun: degerler.gun,
    bolmeTuru,
    bolunenler,
  });
  if (!sonuc.success) return { hata: sonuc.error.issues[0].message, degerler };

  const d = sonuc.data;
  const paylar = paylariOku(
    d.bolmeTuru,
    d.bolunenler,
    degerler.payDegerleri,
    d.tutarKurus,
  );
  if ("hata" in paylar) return { hata: paylar.hata, degerler };

  const supabase = await createClient();
  const { error } = await supabase.rpc("duzenli_kaydet", {
    p_id: d.duzenliId,
    p_grup_id: d.grupId,
    p_aciklama: d.aciklama,
    p_tutar_kurus: d.tutarKurus,
    p_odeyen_id: d.odeyenId,
    p_kategori: d.kategori,
    p_gun: d.gun,
    p_bolme_turu: d.bolmeTuru,
    p_paylar: paylar.paylar,
  });
  if (error) {
    return {
      hata: hataMesaji(
        error,
        "Düzenli ödeme kaydedilemedi. Lütfen tekrar dene.",
      ),
      degerler,
    };
  }

  refresh();
  return { basarili: true };
}

export type DuzenliSonucu = { hata: string } | { basarili: true };

export async function duzenliDurumu(
  duzenliId: string,
  aktif: boolean,
): Promise<DuzenliSonucu> {
  if (!z.uuid().safeParse(duzenliId).success)
    return { hata: "Geçersiz kayıt." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("duzenli_durumu", {
    p_id: duzenliId,
    p_aktif: aktif,
  });
  if (error)
    return { hata: hataMesaji(error, "İşlem yapılamadı. Lütfen tekrar dene.") };
  refresh();
  return { basarili: true };
}

export async function duzenliSil(duzenliId: string): Promise<DuzenliSonucu> {
  if (!z.uuid().safeParse(duzenliId).success)
    return { hata: "Geçersiz kayıt." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("duzenli_sil", { p_id: duzenliId });
  if (error)
    return { hata: hataMesaji(error, "Silinemedi. Lütfen tekrar dene.") };
  refresh();
  return { basarili: true };
}
