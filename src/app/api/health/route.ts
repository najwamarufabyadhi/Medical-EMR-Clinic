import { NextResponse } from "next/server";
import { isSupabaseServerConfigured } from "@/lib/supabase/server";

export async function GET() {
  const supabaseConfigured = isSupabaseServerConfigured();

  return NextResponse.json({
    status: "ok",
    service: "MediCore EMR & Clinic Management System",
    supabaseConfigured,
    timestamp: new Date().toISOString(),
  });
}
