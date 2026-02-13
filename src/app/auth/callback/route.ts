import { NextResponse } from "next/server";
import { supabaseServer } from "../../../lib/supabase/server";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");

  if (code) {
    const supabase = await supabaseServer();
    await supabase.auth.exchangeCodeForSession(code);
  }

  // after exchanging the code, send user to the dashboard
  return NextResponse.redirect(new URL("/app", requestUrl.origin));
}
