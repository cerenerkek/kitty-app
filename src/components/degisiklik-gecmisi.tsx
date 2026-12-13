import { Paperclip, Pencil, Plus, Trash2, type LucideIcon } from "lucide-react";
import { KatlanirKart } from "@/components/katlanir-kart";
import { formatTL } from "@/lib/para";
import { formatAn } from "@/lib/tarih";

type HarcamaGoruntusu = { aciklama: string; tutar_kurus: number };

export type GecmisKaydi = {
  id: number;
  expense_id: string;
  islem:
    "eklendi" | "duzenlendi" | "silindi" | "fis_eklendi" | "fis_kaldirildi";
  yapan_id: string | null;
  eski: HarcamaGoruntusu | null;
  yeni: HarcamaGoruntusu | null;
  zaman: string;
};

const FIILLER: Record<GecmisKaydi["islem"], [string, string]> = {
  eklendi: ["harcama ekledi", "harcama ekledin"],
  duzenlendi: ["harcamayı düzenledi", "harcamayı düzenledin"],
  silindi: ["harcamayı sildi", "harcamayı sildin"],
  fis_eklendi: ["fiş ekledi", "fiş ekledin"],
  fis_kaldirildi: ["fişi kaldırdı", "fişi kaldırdın"],
};

const SIMGELER: Record<GecmisKaydi["islem"], [LucideIcon, string]> = {
  eklendi: [Plus, "bg-vurgu text-vurgu-yazi"],
  duzenlendi: [Pencil, "bg-muted text-foreground"],
  silindi: [Trash2, "bg-destructive/10 text-destructive"],
  fis_eklendi: [Paperclip, "bg-muted text-foreground"],
  fis_kaldirildi: [Paperclip, "bg-muted text-muted-foreground"],
};

export function DegisiklikGecmisi({
  kayitlar,
  isimler,
  benimId,
  baslik = "Son değişiklikler",
  doldur,
}: {
  kayitlar: GecmisKaydi[];
  isimler: Map<string, string>;
  benimId: string;
  baslik?: string;
  doldur?: "lg" | "xl";
}) {
  return (
    <KatlanirKart baslik={baslik} doldur={doldur}>
      {kayitlar.length === 0 ? (
        <p className="text-sm text-muted-foreground">Henüz değişiklik yok.</p>
      ) : (
        <ul
          className={`flex flex-col divide-y ${
            doldur === "xl"
              ? "lg:max-h-[24rem] lg:overflow-y-auto lg:pr-1 xl:max-h-none xl:overflow-visible"
              : doldur
                ? ""
                : "lg:max-h-[24rem] lg:overflow-y-auto lg:pr-1"
          }`}
        >
          {kayitlar.map((k) => {
            const benMiyim = k.yapan_id === benimId;
            const kim = benMiyim
              ? "Sen"
              : k.yapan_id
                ? (isimler.get(k.yapan_id) ?? "Eski üye")
                : "Bilinmeyen";
            const fiil = FIILLER[k.islem][benMiyim ? 1 : 0];
            const [Simge, renk] = SIMGELER[k.islem];

            const harcama = k.yeni ?? k.eski;
            const tutarDegisti =
              k.islem === "duzenlendi" &&
              k.eski &&
              k.yeni &&
              k.eski.tutar_kurus !== k.yeni.tutar_kurus;

            return (
              <li
                key={k.id}
                className="flex items-start gap-3 py-2.5 text-sm first:pt-0 last:pb-0"
              >
                <span
                  aria-hidden
                  className={`flex size-7 shrink-0 items-center justify-center rounded-full ${renk}`}
                >
                  <Simge className="size-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p>
                    <b>{kim}</b> {fiil}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {harcama ? `"${harcama.aciklama}" · ` : ""}
                    {tutarDegisti
                      ? `${formatTL(k.eski!.tutar_kurus)} → ${formatTL(k.yeni!.tutar_kurus)}`
                      : harcama
                        ? formatTL(harcama.tutar_kurus)
                        : ""}
                    {" · "}
                    {formatAn(k.zaman)}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </KatlanirKart>
  );
}
