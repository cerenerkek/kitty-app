"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

const DOLDUR_KART = {
  lg: "lg:absolute lg:inset-0",
  xl: "xl:absolute xl:inset-0",
};

const DOLDUR_ICERIK = {
  lg: "lg:min-h-0 lg:flex-1 lg:overflow-y-auto",
  xl: "xl:min-h-0 xl:flex-1 xl:overflow-y-auto",
};

export function KatlanirKart({
  baslik,
  eylem,
  children,
  varsayilanAcik = true,
  katlanir = true,
  doldur,
  icerikClassName = "",
}: {
  baslik: ReactNode;
  eylem?: ReactNode;
  children: ReactNode;
  varsayilanAcik?: boolean;
  katlanir?: boolean;
  doldur?: "lg" | "xl";
  icerikClassName?: string;
}) {
  const [acik, setAcik] = useState(varsayilanAcik);
  const icerikId = useId();
  const katlanabilir = katlanir && !doldur;
  const gorunur = !katlanabilir || acik;

  return (
    <Card className={doldur ? DOLDUR_KART[doldur] : ""}>
      <div className="flex items-center gap-2 px-(--card-spacing)">
        {katlanabilir ? (
          <button
            type="button"
            onClick={() => setAcik((a) => !a)}
            aria-expanded={acik}
            aria-controls={icerikId}
            className="group/baslik -mx-1 flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-0.5 text-left text-base font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="flex min-w-0 flex-1 items-center gap-2">
              {baslik}
            </span>
            <ChevronDown
              className={`size-4 shrink-0 text-muted-foreground transition-transform group-hover/baslik:text-foreground ${
                acik ? "" : "-rotate-90"
              }`}
              aria-hidden
            />
          </button>
        ) : (
          <h2 className="flex min-w-0 flex-1 items-center gap-2 py-0.5 text-base font-medium">
            {baslik}
          </h2>
        )}
        {eylem && gorunur && <div className="shrink-0">{eylem}</div>}
      </div>
      {gorunur && (
        <CardContent
          id={icerikId}
          className={`${doldur ? DOLDUR_ICERIK[doldur] : ""} ${icerikClassName}`}
        >
          {children}
        </CardContent>
      )}
    </Card>
  );
}
