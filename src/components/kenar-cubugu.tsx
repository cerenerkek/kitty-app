"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  ChevronDown,
  LayoutGrid,
  Plus,
} from "lucide-react";
import { grupArsivle } from "@/app/gruplar/actions";
import { GrupSatirMenusu } from "@/components/grup-satir-menusu";
import { OnayPenceresi } from "@/components/onay-penceresi";

type Grup = { id: string; ad: string };

export function KenarCubugu({
  gruplar,
  arsiv = [],
  onSec,
}: {
  gruplar: (Grup & { yonetici: boolean })[];
  arsiv?: Grup[];
  onSec?: () => void;
}) {
  const yol = usePathname();
  const buGrup = (id: string) =>
    yol === `/gruplar/${id}` || yol.startsWith(`/gruplar/${id}/`);
  const [arsivAcik, setArsivAcik] = useState(() =>
    arsiv.some((g) => buGrup(g.id)),
  );

  const satir =
    "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition dar:justify-center dar:px-0";
  const pasif = "text-muted-foreground hover:bg-accent hover:text-foreground";
  const aktif = "bg-sidebar-accent font-medium text-sidebar-accent-foreground";
  const yazi = "truncate dar:sr-only";

  return (
    <nav
      aria-label="Gruplarım"
      className="flex flex-col gap-1 p-3 dar:px-2"
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a")) onSec?.();
      }}
    >
      <Link
        href="/gruplar"
        title="Tüm gruplar"
        aria-current={yol === "/gruplar" ? "page" : undefined}
        className={`${satir} ${yol === "/gruplar" ? aktif : pasif}`}
      >
        <LayoutGrid className="size-4 shrink-0" aria-hidden />
        <span className={yazi}>Tüm gruplar</span>
      </Link>

      <p className="mt-4 px-2 text-xs font-medium text-muted-foreground dar:hidden">
        Gruplarım
      </p>
      {gruplar.length === 0 ? (
        <p className="px-2 py-1.5 text-sm text-muted-foreground dar:hidden">
          {arsiv.length > 0 ? "Aktif grup yok" : "Henüz grup yok"}
        </p>
      ) : (
        gruplar.map((g) => (
          <div key={g.id} className="group/satir relative dar:hidden">
            <Link
              href={`/gruplar/${g.id}`}
              title={g.ad}
              aria-current={buGrup(g.id) ? "page" : undefined}
              className={`${satir} pr-9 ${buGrup(g.id) ? aktif : pasif}`}
            >
              <span className="truncate">{g.ad}</span>
            </Link>
            <GrupSatirMenusu
              grupId={g.id}
              grupAdi={g.ad}
              yonetici={g.yonetici}
            />
          </div>
        ))
      )}

      {arsiv.length > 0 && (
        <>
          <Link
            href="/gruplar#arsiv"
            title="Arşiv"
            className={`${satir} mt-2 hidden dar:flex ${pasif}`}
          >
            <Archive className="size-4 shrink-0" aria-hidden />
            <span className="sr-only">Arşiv ({arsiv.length})</span>
          </Link>
          <button
            type="button"
            onClick={() => setArsivAcik((a) => !a)}
            aria-expanded={arsivAcik}
            className={`${satir} mt-2 w-full dar:hidden ${pasif}`}
          >
            <Archive className="size-4 shrink-0" aria-hidden />
            <span className="flex-1 truncate text-left">
              Arşiv ({arsiv.length})
            </span>
            <ChevronDown
              className={`size-4 shrink-0 transition ${arsivAcik ? "rotate-180" : ""}`}
              aria-hidden
            />
          </button>
          {arsivAcik &&
            arsiv.map((g) => (
              <div key={g.id} className="relative dar:hidden">
                <Link
                  href={`/gruplar/${g.id}`}
                  title={g.ad}
                  aria-current={buGrup(g.id) ? "page" : undefined}
                  className={`${satir} pr-9 pl-8 ${buGrup(g.id) ? aktif : pasif}`}
                >
                  <span className="truncate">{g.ad}</span>
                </Link>
                <ArsivdenCikar grupId={g.id} grupAdi={g.ad} />
              </div>
            ))}
        </>
      )}

      <Link
        href="/gruplar#yeni-grup"
        title="Yeni grup"
        className={`${satir} mt-2 font-medium text-marka hover:bg-accent`}
      >
        <Plus className="size-4 shrink-0" aria-hidden />
        <span className={yazi}>Yeni grup</span>
      </Link>
    </nav>
  );
}

function ArsivdenCikar({ grupId, grupAdi }: { grupId: string; grupAdi: string }) {
  const [bekliyor, baslat] = useTransition();
  const [hata, setHata] = useState<string | null>(null);

  return (
    <>
      <button
        type="button"
        disabled={bekliyor}
        onClick={() =>
          baslat(async () => {
            const sonuc = await grupArsivle(grupId, false);
            if ("hata" in sonuc) setHata(sonuc.hata);
          })
        }
        title="Arşivden çıkar"
        aria-label={`${grupAdi} grubunu arşivden çıkar`}
        className="absolute top-1/2 right-1 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition hover:bg-background hover:text-foreground disabled:opacity-50"
      >
        <ArchiveRestore className="size-4" aria-hidden />
      </button>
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
