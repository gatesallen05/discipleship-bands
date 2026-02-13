"use server";

import { supabaseServer } from "../../../../lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

function getWeekStart(d: Date) {
  const date = new Date(d);
  const day = date.getDay(); // 0 Sun..6 Sat
  const diff = (day + 6) % 7; // Monday start
  date.setDate(date.getDate() - diff);
  date.setHours(0, 0, 0, 0);
  return date.toISOString().slice(0, 10); // YYYY-MM-DD
}

export async function submitCheckin(bandId: string, formData: FormData) {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) redirect("/login");

  const week_start = getWeekStart(new Date());

  const answers = {
    soul: String(formData.get("soul") || "").trim(),
    spirit_scriptures: String(formData.get("spirit_scriptures") || "").trim(),
    struggles_successes: String(formData.get("struggles_successes") || "").trim(),
    service: String(formData.get("service") || "").trim(),
    sins_secrets: String(formData.get("sins_secrets") || "").trim(),
  };

  const { error } = await supabase.from("checkins").upsert(
    {
      band_id: bandId,
      user_id: user.id,
      week_start,
      answers,
    },
    { onConflict: "band_id,user_id,week_start" }
  );

  if (error) throw new Error(`Submit check-in failed: ${error.message}`);

  revalidatePath(`/app/bands/${bandId}`);
}
