import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatTL } from "@/lib/para";
import { formatGun } from "@/lib/tarih";
import { KategoriSimgesi } from "@/components/kategori-simgesi";
import { HarcamaSilButonu } from "@/components/harcama-sil-butonu";
import { Repeat } from "lucide-react";

export type Harcama = {
  id: string;
  aciklama: string;
  tutar_kurus: number;
  kategori: string;
  tarih: string;
  odeyen_id: string;
  olusturan_id: string | null;
  fis_yolu: string | null;
  duzenli_id?: string | null;
  expense_splits: { user_id: string; pay_kurus: number }[];
};

export function HarcamaListesi({
  grupId,
  harcamalar,
  isimler,
  benimId,
  yoneticiyim,
  fisLinkleri,
}: {
  grupId: string;
  harcamalar: Harcama[];
  isimler: Map<string, string>;
  benimId: string;
  yoneticiyim: boolean;
  fisLinkleri: Map<string, string>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Harcamalar</CardTitle>
      </CardHeader>
      <CardContent>
        {harcamalar.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Henüz harcama yok. İlkini yukarıdan ekle.
          </p>
        ) : (
          <ul className="flex flex-col divide-y lg:max-h-[36rem] lg:overflow-y-auto lg:pr-1">
            {harcamalar.map((h) => {
              const odeyenMetni =
                h.odeyen_id === benimId
                  ? "Sen ödedin"
                  : `${isimler.get(h.odeyen_id) ?? "Eski üye"} ödedi`;
              const benimPayim = h.expense_splits.find(
                (s) => s.user_id === benimId,
              )?.pay_kurus;
              const silebilirim = h.olusturan_id === benimId || yoneticiyim;
              const fisLinki = h.fis_yolu
                ? fisLinkleri.get(h.fis_yolu)
                : undefined;

              return (
                <li
                  key={h.id}
                  className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <KategoriSimgesi kod={h.kategori} />

                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/gruplar/${grupId}/harcama/${h.id}`}
                      className="block truncate font-medium hover:underline"
                    >
                      {h.duzenli_id && (
                        <Repeat
                          className="mr-1 inline size-3.5 text-marka"
                          aria-label="Düzenli ödeme"
                        />
                      )}
                      {h.aciklama}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {odeyenMetni} · {h.expense_splits.length} kişi ·{" "}
                      {formatGun(h.tarih)}
                      {fisLinki && (
                        <>
                          {" · "}
                          <a
                            href={fisLinki}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-marka underline"
                          >
                            📎 Fiş
                          </a>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="font-semibold tabular-nums">
                      {formatTL(h.tutar_kurus)}
                    </p>
                    {benimPayim !== undefined && (
                      <p className="text-xs text-muted-foreground tabular-nums">
                        Payın {formatTL(benimPayim)}
                      </p>
                    )}
                    {silebilirim && (
                      <HarcamaSilButonu
                        harcamaId={h.id}
                        aciklama={h.aciklama}
                        tutarMetni={formatTL(h.tutar_kurus)}
                      />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
