import { redirect } from "next/navigation";
import { supabaseServer } from "../../lib/supabase/server";
import { createBand } from "./actions";

export default async function AppHome() {
  const supabase = await supabaseServer();
  const { data: authData } = await supabase.auth.getUser();

  if (!authData.user) redirect("/login");

  const { data: bands, error } = await supabase
    .from("bands")
    .select("id, name, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    return (
      <div className="p-6">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="mt-4 text-red-600">Error loading bands: {error.message}</p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="mt-2 text-sm text-gray-600">
          You’re logged in as: {authData.user.email}
        </p>
      </div>

      <form action={createBand} className="flex gap-2">
        <input
          name="name"
          className="flex-1 border rounded-xl p-3"
          placeholder="New band name"
        />
        <button type="submit" className="rounded-xl px-4 bg-black text-white">
          Create
        </button>
      </form>

      <div className="space-y-2">
        <h2 className="text-lg font-semibold">Your bands</h2>

        {bands && bands.length > 0 ? (
          <ul className="space-y-2">
            {bands.map((b) => (
              <li key={b.id} className="border rounded-xl p-3">
                <a href={`/app/bands/${b.id}`} className="block">
                  <div className="font-medium">{b.name}</div>
                  <div className="text-xs text-gray-500">{b.id}</div>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-gray-600">
            You don’t have any bands yet. Create one above.
          </p>
        )}
      </div>
    </div>
  );
}
