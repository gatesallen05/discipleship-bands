import { supabaseServer } from "../../../../lib/supabase/server";
import { redirect } from "next/navigation";
import { submitCheckin } from "./actions";

function getWeekStartISO(d: Date) {
  const date = new Date(d);
  const day = date.getDay(); // 0 Sun..6 Sat
  const diff = (day + 6) % 7; // Monday start
  date.setDate(date.getDate() - diff);
  date.setHours(0, 0, 0, 0);
  return date.toISOString().slice(0, 10); // YYYY-MM-DD
}

function isISODate(s: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s);
}

export default async function BandPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id: bandId } = await params;
  const sp = (await searchParams) ?? {};
  const weekParamRaw = sp.week;
  const weekParam = Array.isArray(weekParamRaw) ? weekParamRaw[0] : weekParamRaw;

  const currentWeekStart = getWeekStartISO(new Date());
  const selectedWeekStart =
    weekParam && isISODate(weekParam) ? weekParam : currentWeekStart;

  const isCurrentWeek = selectedWeekStart === currentWeekStart;

  const supabase = await supabaseServer();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) redirect("/login");

  const userId = authData.user.id;

  // Band
  const { data: band, error: bandError } = await supabase
    .from("bands")
    .select("id, name")
    .eq("id", bandId)
    .single();

  if (bandError || !band) {
    return (
      <div className="p-6">
        <h1 className="text-2xl font-semibold">Band not found</h1>
        <p className="mt-4 text-red-600">
          {bandError ? bandError.message : "No band data returned."}
        </p>
        <a className="underline mt-6 inline-block" href="/app">
          ← Back to dashboard
        </a>
      </div>
    );
  }

  // Members
  const { data: members } = await supabase
    .from("band_member_display")
    .select("user_id, email, role, created_at")
    .eq("band_id", bandId)
    .order("created_at", { ascending: true });

  const emailByUserId = new Map<string, string>();
  (members ?? []).forEach((m) => {
    if (m.email) emailByUserId.set(m.user_id, m.email);
  });

  // Week list
  const { data: recentCheckins } = await supabase
    .from("checkins")
    .select("week_start")
    .eq("band_id", bandId)
    .order("week_start", { ascending: false })
    .limit(200);

  const weeks: string[] = [];
  const seen = new Set<string>();

  // Always include current week
  seen.add(currentWeekStart);
  weeks.push(currentWeekStart);

  (recentCheckins ?? []).forEach((r) => {
    const w = String(r.week_start);
    if (!seen.has(w)) {
      seen.add(w);
      weeks.push(w);
    }
  });

  // Selected week check-ins
  const { data: weekCheckinsRaw, error: weekCheckinsError } = await supabase
    .from("checkins")
    .select("id, user_id, week_start, answers, created_at")
    .eq("band_id", bandId)
    .eq("week_start", selectedWeekStart)
    .order("created_at", { ascending: false });

  const weekCheckins = weekCheckinsRaw ?? [];

  const myCheckin = weekCheckins.find((c) => c.user_id === userId);
  const myAnswers = (myCheckin?.answers ?? {}) as Record<string, string>;

  const submittedSet = new Set<string>(weekCheckins.map((c) => c.user_id));

  return (
    <div className="p-6 max-w-2xl space-y-6">
      <a className="underline" href="/app">
        ← Back to dashboard
      </a>

      {/* HEADER + WEEK PICKER */}
      <div className="border rounded-2xl p-6 space-y-3">
        <div>
          <h1 className="text-2xl font-semibold">{band.name}</h1>
          <p className="text-sm text-gray-600 mt-2">
            Viewing week of <span className="font-medium">{selectedWeekStart}</span>
          </p>
        </div>

        <form
          action={`/app/bands/${bandId}`}
          method="get"
          className="flex items-center gap-3"
        >
          <label className="text-sm font-medium" htmlFor="week">
            Week
          </label>

          <select
            id="week"
            name="week"
            className="border rounded-xl p-2"
            defaultValue={selectedWeekStart}
          >
            {weeks.map((w) => (
              <option key={w} value={w}>
                {w === currentWeekStart ? `${w} (Current)` : w}
              </option>
            ))}
          </select>

          <button
            type="submit"
            className="rounded-xl px-3 py-2 bg-black text-white text-sm"
          >
            View
          </button>

          {!isCurrentWeek && (
            <a className="underline text-sm" href={`/app/bands/${bandId}`}>
              Back to current week
            </a>
          )}
        </form>
      </div>

      {/* PROGRESS */}
      <div className="border rounded-2xl p-6 space-y-3">
        <h2 className="text-lg font-semibold">Progress</h2>

        <ul className="space-y-2">
          {(members ?? []).map((m) => {
            const label = m.user_id === userId ? "You" : (m.email ?? m.user_id);
            const submitted = submittedSet.has(m.user_id);
            return (
              <li
                key={m.user_id}
                className="flex items-center justify-between border rounded-xl p-3"
              >
                <div className="font-medium">{label}</div>
                <div className="text-sm">{submitted ? "✅ Submitted" : "⭕ Not yet"}</div>
              </li>
            );
          })}
        </ul>

        {weekCheckinsError && (
          <p className="text-sm text-red-600">
            Error loading check-ins: {weekCheckinsError.message}
          </p>
        )}
      </div>

      {/* YOUR CHECK-IN (editable only for current week) */}
      <div className="border rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-semibold">Your Check-In</h2>

        {!isCurrentWeek && (
          <p className="text-sm text-gray-600">
            You’re viewing a past week. Switch back to the current week to edit.
          </p>
        )}

        <form action={submitCheckin.bind(null, bandId)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">
              1. How is your soul?
            </label>
            <textarea
              name="soul"
              defaultValue={myAnswers.soul ?? ""}
              className="w-full border rounded-xl p-3 min-h-[90px]"
              disabled={!isCurrentWeek}
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">
              2. Spirit and Scriptures
            </label>
            <textarea
              name="spirit_scriptures"
              defaultValue={myAnswers.spirit_scriptures ?? ""}
              className="w-full border rounded-xl p-3 min-h-[90px]"
              disabled={!isCurrentWeek}
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">
              3. Struggles and Successes
            </label>
            <textarea
              name="struggles_successes"
              defaultValue={myAnswers.struggles_successes ?? ""}
              className="w-full border rounded-xl p-3 min-h-[90px]"
              disabled={!isCurrentWeek}
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">4. Service</label>
            <textarea
              name="service"
              defaultValue={myAnswers.service ?? ""}
              className="w-full border rounded-xl p-3 min-h-[90px]"
              disabled={!isCurrentWeek}
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">
              5. Sins and Secrets
            </label>
            <textarea
              name="sins_secrets"
              defaultValue={myAnswers.sins_secrets ?? ""}
              className="w-full border rounded-xl p-3 min-h-[90px]"
              disabled={!isCurrentWeek}
            />
          </div>

          {isCurrentWeek && (
            <button type="submit" className="w-full rounded-xl p-3 bg-black text-white">
              {myCheckin ? "Update check-in" : "Submit check-in"}
            </button>
          )}
        </form>
      </div>

      {/* CHECK-INS FOR SELECTED WEEK */}
      <div className="border rounded-2xl p-6 space-y-3">
        <h2 className="text-lg font-semibold">Check-Ins for {selectedWeekStart}</h2>

        {weekCheckins.length > 0 ? (
          <ul className="space-y-3">
            {weekCheckins.map((c) => {
              const label =
                c.user_id === userId ? "You" : emailByUserId.get(c.user_id) ?? c.user_id;

              const a = (c.answers ?? {}) as Record<string, string>;

              return (
                <li key={c.id} className="border rounded-xl p-4 space-y-3">
                  <div className="text-sm text-gray-600">
                    <span className="font-medium">{label}</span>
                  </div>

                  <div>
                    <div className="text-sm font-medium">1. How is your soul?</div>
                    <div className="text-sm text-gray-700 whitespace-pre-wrap">{a.soul || ""}</div>
                  </div>

                  <div>
                    <div className="text-sm font-medium">2. Spirit and Scriptures</div>
                    <div className="text-sm text-gray-700 whitespace-pre-wrap">
                      {a.spirit_scriptures || ""}
                    </div>
                  </div>

                  <div>
                    <div className="text-sm font-medium">3. Struggles and Successes</div>
                    <div className="text-sm text-gray-700 whitespace-pre-wrap">
                      {a.struggles_successes || ""}
                    </div>
                  </div>

                  <div>
                    <div className="text-sm font-medium">4. Service</div>
                    <div className="text-sm text-gray-700 whitespace-pre-wrap">{a.service || ""}</div>
                  </div>

                  <div>
                    <div className="text-sm font-medium">5. Sins and Secrets</div>
                    <div className="text-sm text-gray-700 whitespace-pre-wrap">
                      {a.sins_secrets || ""}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-gray-600">No check-ins for this week yet.</p>
        )}
      </div>
    </div>
  );
}
