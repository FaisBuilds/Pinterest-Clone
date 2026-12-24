import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { sanitizeNextPath } from "@/lib/validation/auth";
import { getSupabasePublicEnv, hasSupabasePublicEnv } from "./env";

const PROTECTED_PREFIXES = ["/settings", "/create", "/admin"] as const;
const AUTH_ROUTES = new Set(["/login", "/signup"]);

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function buildLoginRedirect(request: NextRequest): NextResponse {
  const loginUrl = request.nextUrl.clone();
  const returnTo = `${request.nextUrl.pathname}${request.nextUrl.search}`;
  loginUrl.pathname = "/login";
  loginUrl.search = "";
  loginUrl.searchParams.set("next", returnTo);
  return NextResponse.redirect(loginUrl);
}

function hasSupabaseAuthCookie(request: NextRequest): boolean {
  return request.cookies
    .getAll()
    .some(
      (cookie) =>
        cookie.name.startsWith("sb-") && cookie.name.includes("-auth-token")
    );
}

export async function updateSession(
  request: NextRequest
): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  const protectedRoute = isProtectedPath(pathname);

  if (!hasSupabasePublicEnv()) {
    if (protectedRoute) {
      return buildLoginRedirect(request);
    }
    return NextResponse.next({ request });
  }

  // Fast path for visitors with no Supabase auth cookie: skip remote auth round-trip
  if (!hasSupabaseAuthCookie(request)) {
    if (protectedRoute) {
      return buildLoginRedirect(request);
    }
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });
  const { url, anonKey } = getSupabasePublicEnv();

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
        if (headers) {
          Object.entries(headers).forEach(([key, value]) => {
            supabaseResponse.headers.set(key, value);
          });
        }
      },
    },
  });

  // Official @supabase/ssr local JWT verification (0ms on asymmetric JWKS projects)
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims?.sub ? data.claims : null;

  if (protectedRoute && !user) {
    return buildLoginRedirect(request);
  }

  if (AUTH_ROUTES.has(pathname) && user) {
    const destination = sanitizeNextPath(
      request.nextUrl.searchParams.get("next"),
      "/"
    );
    return NextResponse.redirect(new URL(destination, request.url));
  }

  return supabaseResponse;
}
