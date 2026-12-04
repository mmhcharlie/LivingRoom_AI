import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { isSupabaseEnabled, supabaseKey, supabaseUrl } from "@/lib/config";

/**
 * Refreshes the Supabase session cookie on every navigation and sends signed-out
 * visitors to /login. This is an optimistic check only — every server action and
 * the chat API verify the user again (and RLS protects the data).
 * In local mode it only checks that a session cookie is present.
 */
const PROTECTED = ["/worlds", "/settings", "/usage", "/api/chat"];

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const isProtected = PROTECTED.some((p) => path === p || path.startsWith(p + "/"));

  // Local mode: built-in accounts. Optimistic cookie check only — the signature is
  // verified on the server for every page and action (lib/auth.ts).
  if (!isSupabaseEnabled()) {
    if (isProtected && !request.cookies.get("lr_session")) return toLogin(request, path);
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && isProtected) return toLogin(request, path);
  if (user && (path === "/login" || path === "/signup")) {
    const url = request.nextUrl.clone();
    url.pathname = "/worlds";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

function toLogin(request: NextRequest, path: string) {
  if (path.startsWith("/api/")) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  url.searchParams.set("next", path);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff2?)$).*)"],
};
