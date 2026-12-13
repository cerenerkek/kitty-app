"use client";

import { useState, useTransition } from "react";
import { davetOlustur } from "@/app/gruplar/actions";
import { Check, Copy, Share2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { KatlanirKart } from "@/components/katlanir-kart";

export function DavetPaylas({
  grupId,
  grupAdi,
}: {
  grupId: string;
  grupAdi: string;
}) {
  const [link, setLink] = useState<string | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [kopyalandi, setKopyalandi] = useState(false);
  const [bekliyor, startTransition] = useTransition();

  const mesaj = `"${grupAdi}" grubuna katıl, harcamaları Kitty'de birlikte takip edelim 🐱`;

  function olustur() {
    setHata(null);
    startTransition(async () => {
      const sonuc = await davetOlustur(grupId);
      if ("hata" in sonuc) setHata(sonuc.hata);
      else setLink(`${window.location.origin}/davet/${sonuc.token}`);
    });
  }

  async function kopyala() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setKopyalandi(true);
      setTimeout(() => setKopyalandi(false), 2000);
    } catch {
      setHata("Kopyalanamadı, linki elle seçip kopyala.");
    }
  }

  async function paylas() {
    if (!link) return;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Kitty", text: mesaj, url: link });
      } catch {}
    } else {
      kopyala();
    }
  }

  return (
    <KatlanirKart
      baslik={
        <>
          <UserPlus className="size-4 text-marka" aria-hidden />
          Arkadaşlarını davet et
        </>
      }
      icerikClassName="flex flex-col gap-2"
    >
      {!link ? (
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">Link 7 gün geçerli.</p>
          <Button size="sm" onClick={olustur} disabled={bekliyor}>
            {bekliyor ? "Oluşturuluyor..." : "Davet linki oluştur"}
          </Button>
        </div>
      ) : (
        <>
          <div className="flex gap-2">
            <Input
              value={link}
              readOnly
              aria-label="Davet linki"
              onFocus={(e) => e.currentTarget.select()}
              className="min-w-0 flex-1"
            />
            <Button
              variant="outline"
              size="icon"
              onClick={kopyala}
              aria-label={kopyalandi ? "Kopyalandı" : "Linki kopyala"}
              title={kopyalandi ? "Kopyalandı" : "Kopyala"}
            >
              {kopyalandi ? <Check aria-hidden /> : <Copy aria-hidden />}
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`${mesaj}\n${link}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-7 items-center rounded-full bg-primary px-3 text-xs font-medium text-primary-foreground transition hover:bg-primary/90"
            >
              WhatsApp&apos;ta paylaş
            </a>
            <button
              type="button"
              onClick={paylas}
              className="inline-flex h-7 items-center gap-1 rounded-full border px-3 text-xs transition hover:bg-accent"
            >
              <Share2 className="size-3" aria-hidden />
              Diğer
            </button>
            <span className="ml-auto text-xs text-muted-foreground">
              7 gün geçerli
            </span>
          </div>
        </>
      )}
      {hata && (
        <p role="alert" className="text-sm text-destructive">
          {hata}
        </p>
      )}
    </KatlanirKart>
  );
}
