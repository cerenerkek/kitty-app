"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown } from "lucide-react";

export type Secenek = { deger: string; etiket: string; simge?: ReactNode };

type Konum = { left: number; width: number; top?: number; bottom?: number };

export function Secici({
  id,
  name,
  secenekler,
  varsayilan,
  onDegisti,
}: {
  id: string;
  name: string;
  secenekler: Secenek[];
  varsayilan?: string;
  onDegisti?: (deger: string) => void;
}) {
  const [deger, setDeger] = useState(varsayilan ?? secenekler[0]?.deger ?? "");
  const [konum, setKonum] = useState<Konum | null>(null);
  const [etkin, setEtkin] = useState(0);
  const dugme = useRef<HTMLButtonElement>(null);
  const liste = useRef<HTMLUListElement>(null);
  const listeId = useId();

  const secili = secenekler.find((s) => s.deger === deger) ?? secenekler[0];

  useEffect(() => {
    if (!konum) return;
    liste.current?.focus();
    const kapat = () => setKonum(null);
    const disari = (e: PointerEvent) => {
      const hedef = e.target as Node;
      if (liste.current?.contains(hedef) || dugme.current?.contains(hedef)) {
        return;
      }
      kapat();
    };
    document.addEventListener("pointerdown", disari);
    window.addEventListener("resize", kapat);
    window.addEventListener("scroll", kapat, true);
    return () => {
      document.removeEventListener("pointerdown", disari);
      window.removeEventListener("resize", kapat);
      window.removeEventListener("scroll", kapat, true);
    };
  }, [konum]);

  useEffect(() => {
    if (!konum) return;
    liste.current
      ?.querySelector<HTMLElement>(`[data-sira="${etkin}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [konum, etkin]);

  function ac() {
    if (konum) return setKonum(null);
    const r = dugme.current!.getBoundingClientRect();
    const yukseklik = Math.min(secenekler.length * 40 + 12, 288);
    const asagiSigar = r.bottom + 6 + yukseklik <= window.innerHeight;
    setEtkin(Math.max(0, secenekler.indexOf(secili)));
    setKonum(
      asagiSigar
        ? { left: r.left, width: r.width, top: r.bottom + 6 }
        : {
            left: r.left,
            width: r.width,
            bottom: window.innerHeight - r.top + 6,
          },
    );
  }

  function sec(i: number) {
    const s = secenekler[i];
    if (!s) return;
    setDeger(s.deger);
    onDegisti?.(s.deger);
    setKonum(null);
    dugme.current?.focus();
  }

  function tus(e: React.KeyboardEvent) {
    const son = secenekler.length - 1;
    const hareket: Record<string, () => void> = {
      ArrowDown: () => setEtkin((i) => Math.min(son, i + 1)),
      ArrowUp: () => setEtkin((i) => Math.max(0, i - 1)),
      Home: () => setEtkin(0),
      End: () => setEtkin(son),
      Enter: () => sec(etkin),
      " ": () => sec(etkin),
      Escape: () => {
        setKonum(null);
        dugme.current?.focus();
      },
      Tab: () => setKonum(null),
    };
    const is = hareket[e.key];
    if (is) {
      if (e.key !== "Tab") e.preventDefault();
      if (e.key === "Escape") e.stopPropagation();
      is();
      return;
    }
    if (e.key.length === 1) {
      const harf = e.key.toLocaleLowerCase("tr");
      const bulunan = secenekler.findIndex((s, i) =>
        i > etkin ? s.etiket.toLocaleLowerCase("tr").startsWith(harf) : false,
      );
      const bas = secenekler.findIndex((s) =>
        s.etiket.toLocaleLowerCase("tr").startsWith(harf),
      );
      const hedef = bulunan >= 0 ? bulunan : bas;
      if (hedef >= 0) setEtkin(hedef);
    }
  }

  return (
    <>
      <input type="hidden" name={name} value={secili?.deger ?? ""} />
      <button
        ref={dugme}
        id={id}
        type="button"
        onClick={ac}
        onKeyDown={(e) => {
          if (["ArrowDown", "ArrowUp"].includes(e.key) && !konum) {
            e.preventDefault();
            ac();
          }
        }}
        aria-haspopup="listbox"
        aria-expanded={konum !== null}
        aria-controls={konum ? listeId : undefined}
        className={`flex h-9 w-full items-center gap-2 rounded-full border border-input bg-background pr-3 pl-1.5 text-left text-base shadow-xs transition outline-none hover:border-ring/60 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 md:text-sm dark:bg-input/30 ${
          konum ? "border-ring ring-3 ring-ring/40" : ""
        } ${secili?.simge ? "" : "pl-3.5"}`}
      >
        {secili?.simge}
        <span className="min-w-0 flex-1 truncate">{secili?.etiket}</span>
        <ChevronDown
          className={`size-4 shrink-0 text-muted-foreground transition-transform ${
            konum ? "rotate-180" : ""
          }`}
          aria-hidden
        />
      </button>

      {konum && (
        <ul
          ref={liste}
          id={listeId}
          role="listbox"
          tabIndex={-1}
          aria-labelledby={id}
          aria-activedescendant={`${listeId}-${etkin}`}
          onKeyDown={tus}
          style={{
            left: konum.left,
            top: konum.top,
            bottom: konum.bottom,
            minWidth: konum.width,
          }}
          className="fixed z-[60] max-h-72 overflow-y-auto rounded-2xl border bg-popover p-1.5 text-popover-foreground shadow-xl outline-none"
        >
          {secenekler.map((s, i) => {
            const seciliMi = s.deger === secili?.deger;
            return (
              <li
                key={s.deger}
                id={`${listeId}-${i}`}
                data-sira={i}
                role="option"
                aria-selected={seciliMi}
                onPointerEnter={() => setEtkin(i)}
                onClick={() => sec(i)}
                className={`flex cursor-pointer items-center gap-2 rounded-full py-1.5 pr-3 text-sm transition ${
                  s.simge ? "pl-1.5" : "pl-3"
                } ${
                  seciliMi
                    ? "bg-vurgu font-medium text-vurgu-yazi"
                    : i === etkin
                      ? "bg-accent"
                      : ""
                }`}
              >
                {s.simge}
                <span className="flex-1 truncate">{s.etiket}</span>
                <Check
                  className={`size-4 shrink-0 ${seciliMi ? "" : "invisible"}`}
                  aria-hidden
                />
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
