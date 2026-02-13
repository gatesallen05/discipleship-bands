import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

/**
 * Safe Supabase server client for Next.js App Router.
 * In Next.js 16+, cookies can ONLY be set in Route Handlers or Server Actions.
 * So we "try" to set cookies, but if Next blocks it during a normal render,
 * we silently ignore it.
 */
export async function supabaseServer() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // This will throw when called from a Server Component render.
            // It's safe to ignore; session refresh will be handled in routes/actions.
          }
        },
      },
    }
  );
}
