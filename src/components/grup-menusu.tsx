import { cache } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { KenarCubugu } from "@/components/kenar-cubugu";
import { MobilMenu } from "@/components/mobil-menu";

type MenuGrubu = {
  id: string;
  ad: string;
  arsivlenen_gruplar: { group_id: string }[];
  group_members: { rol: string }[];
};

const gruplariGetir = cache(async () => {
  await connection();
  const supabase = await createClient();
  const { data: oturum } = await supabase.auth.getClaims();
  const benimId = oturum?.claims.sub;
  if (!benimId) return { aktifler: [], arsivdekiler: [] };

  const { data } = await supabase
    .from("groups")
    .select("id, ad, arsivlenen_gruplar(group_id), group_members(rol)")
    .eq("group_members.user_id", benimId)
    .order("created_at", { ascending: false })
    .overrideTypes<MenuGrubu[], { merge: false }>();

  const hepsi = data ?? [];
  return {
    aktifler: hepsi
      .filter((g) => g.arsivlenen_gruplar.length === 0)
      .map((g) => ({
        id: g.id,
        ad: g.ad,
        yonetici: g.group_members[0]?.rol === "admin",
      })),
    arsivdekiler: hepsi
      .filter((g) => g.arsivlenen_gruplar.length > 0)
      .map(({ id, ad }) => ({ id, ad })),
  };
});

export async function GrupMenusu() {
  const { aktifler, arsivdekiler } = await gruplariGetir();
  return <KenarCubugu gruplar={aktifler} arsiv={arsivdekiler} />;
}

export async function MobilGrupMenusu() {
  const { aktifler, arsivdekiler } = await gruplariGetir();
  return <MobilMenu gruplar={aktifler} arsiv={arsivdekiler} />;
}
