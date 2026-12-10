import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Archive, ChevronRight, Users } from "lucide-react";
import { YeniGrupAlani } from "@/components/yeni-grup-alani";

export const metadata: Metadata = { title: "Gruplarım · Kitty" };

type GrupSatiri = {
  id: string;
  ad: string;
  group_members: { count: number }[];
  arsivlenen_gruplar: { group_id: string }[];
};

export default async function GruplarSayfasi() {
  await connection();
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/giris");

  const [{ data: profil }, { data: gruplar }] = await Promise.all([
    supabase.from("profiles").select("ad_soyad").eq("id", user.id).single(),
    supabase
      .from("groups")
      .select("id, ad, group_members(count), arsivlenen_gruplar(group_id)")
      .order("created_at", { ascending: false })
      .overrideTypes<GrupSatiri[], { merge: false }>(),
  ]);

  const hepsi = gruplar ?? [];
  const aktifler = hepsi.filter((g) => g.arsivlenen_gruplar.length === 0);
  const arsivdekiler = hepsi.filter((g) => g.arsivlenen_gruplar.length > 0);

  const acikHesaplar = new Set<string>();
  await Promise.all(
    arsivdekiler.map(async (g) => {
      const { data } = await supabase.rpc("grup_bakiyeleri", {
        p_grup_id: g.id,
      });
      const benim = ((data ?? []) as { uye_id: string; net_kurus: number }[])
        .find((b) => b.uye_id === user.id);
      if (benim && Number(benim.net_kurus) !== 0) acikHesaplar.add(g.id);
    }),
  );

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 py-8 lg:max-w-5xl lg:px-8">
      <section>
        <h1 className="text-2xl font-bold">
          Merhaba {profil?.ad_soyad ?? user.email}
        </h1>
        <p className="text-muted-foreground">Gruplarını buradan yönet.</p>
      </section>

      <YeniGrupAlani baslangictaAcik={hepsi.length === 0} />

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-muted-foreground">
          Gruplarım
        </h2>

        {aktifler.length === 0 ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {hepsi.length === 0
                  ? "Henüz bir grubun yok"
                  : "Aktif grubun yok"}
              </CardTitle>
              <CardDescription>
                {hepsi.length === 0
                  ? "Yukarıdan ilk grubunu kur ya da bir davet linkine tıkla."
                  : "Bütün grupların arşivde. Aşağıdan açabilirsin."}
              </CardDescription>
            </CardHeader>
          </Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {aktifler.map((g) => (
              <GrupKarti key={g.id} grup={g} />
            ))}
          </div>
        )}
      </section>

      {arsivdekiler.length > 0 && (
        <section id="arsiv" className="flex scroll-mt-20 flex-col gap-3">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
            <Archive className="size-4" aria-hidden />
            Arşiv ({arsivdekiler.length})
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {arsivdekiler.map((g) => (
              <GrupKarti
                key={g.id}
                grup={g}
                arsivde
                acikHesap={acikHesaplar.has(g.id)}
              />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

function GrupKarti({
  grup,
  arsivde = false,
  acikHesap = false,
}: {
  grup: GrupSatiri;
  arsivde?: boolean;
  acikHesap?: boolean;
}) {
  const uyeSayisi = grup.group_members[0]?.count ?? 0;
  return (
    <Link
      href={`/gruplar/${grup.id}`}
      className={`group flex items-center gap-3 rounded-xl border bg-card p-4 shadow-xs transition hover:border-foreground/20 hover:shadow-sm ${
        arsivde ? "opacity-75 hover:opacity-100" : ""
      }`}
    >
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{grup.ad}</p>
        <p className="flex items-center gap-1 text-sm text-muted-foreground">
          <Users className="size-3.5" aria-hidden />
          {uyeSayisi} üye
        </p>
        {acikHesap && (
          <p className="mt-1 text-xs font-medium text-uyari">
            Kapanmamış hesabın var
          </p>
        )}
      </div>
      <ChevronRight
        className="size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-foreground"
        aria-hidden
      />
    </Link>
  );
}