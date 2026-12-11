import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { canAccessPath } from "@/lib/auth/rbac";
import type { StaffRole } from "@/types/database";

const PUBLIC_PATHS = [
  "/",
  "/login",
  "/queue-display",
  "/api/health",
  "/api/auth/login",
];

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`)
  );
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const { pathname } = request.nextUrl;

  // Jangan jalankan cek sesi pada healthcheck dan endpoint login
  if (
    pathname === "/api/health" ||
    pathname.startsWith("/api/auth/login")
  ) {
    return supabaseResponse;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (
    !url ||
    !key ||
    url.includes("your-project-id") ||
    (!url.startsWith("https://") && !url.startsWith("http://"))
  ) {
    return supabaseResponse;
  }

  try {
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    });

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user && !isPublicPath(pathname)) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("redirectTo", pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (user && pathname === "/login") {
      if (request.nextUrl.searchParams.get("error") === "inactive_profile") {
        return supabaseResponse;
      }
      const { data: loginProfile } = await supabase
        .from("profiles")
        .select("is_active")
        .eq("id", user.id)
        .maybeSingle();

      if (loginProfile?.is_active) {
        const dashboardUrl = request.nextUrl.clone();
        dashboardUrl.pathname = "/dashboard";
        dashboardUrl.search = "";
        return NextResponse.redirect(dashboardUrl);
      }
      return supabaseResponse;
    }

    if (user && !isPublicPath(pathname)) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("role, is_active")
        .eq("id", user.id)
        .single();

      if (!profile || !profile.is_active) {
        const loginUrl = request.nextUrl.clone();
        loginUrl.pathname = "/login";
        loginUrl.searchParams.set("error", "inactive_profile");
        return NextResponse.redirect(loginUrl);
      }

      const role = profile.role as StaffRole;
      if (!canAccessPath(role, pathname)) {
        const deniedUrl = request.nextUrl.clone();
        deniedUrl.pathname = "/dashboard";
        deniedUrl.searchParams.set("error", "forbidden");
        return NextResponse.redirect(deniedUrl);
      }
    }
  } catch {
    if (!isPublicPath(pathname)) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      return NextResponse.redirect(loginUrl);
    }
  }

  return supabaseResponse;
}
