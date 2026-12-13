"use client";

import { useActionState, useState } from "react";
import { Plus } from "lucide-react";
import { odemeKaydet } from "@/app/odemeler/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Secici } from "@/components/secici";

type Kisi = { id: string; ad: string };

export function OdemeFormu({
  grupId,
  kisiler,
  benimId,
  bugun,
}: {
  grupId: string;
  kisiler: Kisi[];
  benimId: string;
  bugun: string;
}) {
  const [durum, formAction, bekliyor] = useActionState(odemeKaydet, undefined);
  const d = durum?.degerler;

  const [surum, setSurum] = useState(0);
  const [sonDurum, setSonDurum] = useState(durum);
  if (durum !== sonDurum) {
    setSonDurum(durum);
    setSurum((s) => s + 1);
  }

  const ilkDiger = kisiler.find((k) => k.id !== benimId);
  if (!ilkDiger) return null;

  const secenekler = kisiler.map((k) => ({
    deger: k.id,
    etiket: k.id === benimId ? `${k.ad} (sen)` : k.ad,
  }));

  return (
    <details className="rounded-lg border px-3 py-2">
      <summary className="cursor-pointer text-sm font-medium text-marka">
        <Plus className="mr-1 inline size-4 align-[-3px]" aria-hidden />
        Başka bir ödeme kaydet (kısmi ya da farklı tutar)
      </summary>

      <form action={formAction} className="mt-3 flex flex-col gap-3">
        <input type="hidden" name="grupId" value={grupId} />
        <input type="hidden" name="tarih" value={bugun} />

        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="odeme-odeyen">Kim ödedi?</Label>
            <Secici
              key={`odeyen-${surum}`}
              id="odeme-odeyen"
              name="odeyen"
              secenekler={secenekler}
              varsayilan={d?.odeyen ?? benimId}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="odeme-alan">Kime?</Label>
            <Secici
              key={`alan-${surum}`}
              id="odeme-alan"
              name="alan"
              secenekler={secenekler}
              varsayilan={d?.alan ?? ilkDiger.id}
            />
          </div>
        </div>

        <div className="flex items-end gap-2">
          <div className="flex flex-1 flex-col gap-1.5">
            <Label htmlFor="odeme-tutar">Tutar (₺)</Label>
            <Input
              id="odeme-tutar"
              name="tutar"
              inputMode="decimal"
              placeholder="0,00"
              defaultValue={d?.tutar}
              autoComplete="off"
              required
            />
          </div>
          <Button type="submit" disabled={bekliyor}>
            {bekliyor ? "Kaydediliyor..." : "Kaydet"}
          </Button>
        </div>

        {durum?.hata && (
          <p role="alert" className="text-sm text-destructive">
            {durum.hata}
          </p>
        )}
        {durum?.basarili && (
          <p role="status" className="text-sm text-marka">
            Ödeme kaydedildi ✓
          </p>
        )}
      </form>
    </details>
  );
}
