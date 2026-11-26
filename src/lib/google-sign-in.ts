import { supabase } from "@/integrations/supabase/client";

/**
 * Google sign-in straight through Supabase Auth.
 *
 * The Lovable helper (`@/integrations/lovable`) relies on a `/~oauth/*` route that only
 * exists on Lovable hosting and returns 404 on Vercel. This variant works on any host,
 * as long as the host's URL is listed under Supabase -> Authentication -> URL Configuration
 * (Redirect URLs) and Google is enabled as a provider.
 */
export async function signInWithGoogle(): Promise<{ error: Error | null }> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: window.location.origin },
  });
  return { error };
}
