"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { Archive, MoreHorizontal, Trash2 } from "lucide-react";
import {
  grupAcikBorcVarMi,
  grupArsivle,
  grupSil,
} from "@/app/gruplar/actions";
import { OnayPenceresi } from "@/components/onay-penceresi";

type Konum = { right: number; top?: number; bottom?: number };

export function GrupSatirMenusu({
  grupId,
  grupAdi,
  yonetici,
}: {
  grupId: string;
  grupAdi: string;
  yonetici: boolean;
}) {
  const [konum, setKonum] = useState<Konum | null>(null);
  const [silAcik, setSilAcik] = useState(false);
  const [borcVar, setBorcVar] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const [bekliyor, baslat] = useTransition();
  const dugme = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!konum) return;
    const kapat = () => setKonum(null);
    const disari = (e: PointerEvent) => {
      const hedef = e.target as Node;
      if (menu.current?.contains(hedef) || dugme.current?.contains(hedef)) {
        return;
      }
      kapat();
    };
    const tus = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      kapat();
      dugme.current?.focus();
    };
    document.addEventListener("pointerdown", disari);
    document.addEventListener("keydown", tus, true);
    window.addEventListener("resize", kapat);
    window.addEventListener("scroll", kapat, true);
    return () => {
      document.removeEventListener("pointerdown", disari);
      document.removeEventListener("keydown", tus, true);
      window.removeEventListener("resize", kapat);
      window.removeEventListener("scroll", kapat, true);
    };
  }, [konum]);

  function ac() {
    if (konum) return setKonum(null);
    const r = dugme.current!.getBoundingClientRect();
    const right = window.innerWidth - r.right;
    setKonum(
      r.bottom + 110 > window.innerHeight
        ? { right, bottom: window.innerHeight - r.top + 4 }
        : { right, top: r.bottom + 4 },
    );
  }

  function arsivle() {
    setKonum(null);
    baslat(async () => {
      const sonuc = await grupArsivle(grupId, true);
      if ("hata" in sonuc) setHata(sonuc.hata);
    });
  }

  function silmeyiSor() {
    setKonum(null);
    setBorcVar(false);
    setSilAcik(true);
    baslat(async () => setBorcVar(await grupAcikBorcVarMi(grupId)));
  }

  function sil() {
    setSilAcik(false);
    baslat(async () => {
      const veri = new FormData();
      veri.set("grupId", grupId);
      const sonuc = await grupSil(undefined, veri);
      if (sonuc?.hata) setHata(sonuc.hata);
    });
  }

  const oge =
    "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm outline-none transition hover:bg-accent focus-visible:bg-accent disabled:opacity-50";

  return (
    <>
      <button
        ref={dugme}
        type="button"
        onClick={ac}
        disabled={bekliyor}
        aria-label={`${grupAdi} için seçenekler`}
        aria-haspopup="menu"
        aria-expanded={konum !== null}
        data-acik={konum !== null || undefined}
        className="absolute top-1/2 right-1 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition hover:bg-background hover:text-foreground focus-visible:opacity-100 data-acik:bg-background data-acik:text-foreground data-acik:opacity-100 lg:opacity-0 lg:group-hover/satir:opacity-100"
      >
        <MoreHorizontal className="size-4" aria-hidden />
      </button>

      {konum &&
        createPortal(
          <div
            ref={menu}
            role="menu"
            aria-label={`${grupAdi} için seçenekler`}
            style={konum}
            className="fixed z-[60] w-44 rounded-lg border bg-popover p-1 text-popover-foreground shadow-lg"
          >
            <button
              type="button"
              role="menuitem"
              autoFocus
              onClick={arsivle}
              className={oge}
            >
              <Archive className="size-4" aria-hidden />
              Arşive al
            </button>
            {yonetici && (
              <button
                type="button"
                role="menuitem"
                onClick={silmeyiSor}
                className={`${oge} text-destructive hover:bg-destructive/10 focus-visible:bg-destructive/10`}
              >
                <Trash2 className="size-4" aria-hidden />
                Grubu sil
              </button>
            )}
          </div>,
          document.body,
        )}

      <OnayPenceresi
        acik={silAcik}
        baslik={`"${grupAdi}" silinsin mi?`}
        onayEtiketi="Grubu sil"
        tehlikeli
        onVazgec={() => setSilAcik(false)}
        onOnayla={sil}
      >
        <p>
          Bütün harcamalar, ödemeler, fişler ve geçmiş kalıcı olarak silinir.
          Bu işlem geri alınamaz.
        </p>
        {borcVar && (
          <p className="rounded-lg bg-destructive/10 px-3 py-2 text-destructive">
            Grupta kapanmamış borçlar var. Bunların kaydı da kaybolur.
          </p>
        )}
      </OnayPenceresi>

      <OnayPenceresi
        acik={hata !== null}
        baslik="İşlem yapılamadı"
        bilgi
        onVazgec={() => setHata(null)}
      >
        <p>{hata}</p>
      </OnayPenceresi>
    </>
  );
}
