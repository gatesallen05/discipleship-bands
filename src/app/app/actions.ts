"use server";

import { supabaseServer } from "../../lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

export async function createBand(formData: FormData) {
  const name = String(formData.get("name") || "").trim();
  if (!name) return;

  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  const user = data.user;

  if (!user) redirect("/login");

  // Create band
  const { data: band, error: bandError } = await supabase
    .from("bands")
    .insert({
      name,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (bandError) throw new Error(`Create band failed: ${bandError.message}`);
  if (!band) throw new Error("Create band failed: no band returned");

  // Add creator as leader
  const { error: memberError } = await supabase.from("band_members").insert({
    band_id: band.id,
    user_id: user.id,
    role: "leader",
  });

  if (memberError) throw new Error(`Add leader failed: ${memberError.message}`);

  revalidatePath("/app");
}
