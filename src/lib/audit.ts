import { createClient } from "@/lib/supabase/server";

interface AuditInput {
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
}

export async function logAuditEvent({
  action,
  entityType,
  entityId = null,
  metadata = {},
}: AuditInput): Promise<void> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    await supabase.from("audit_logs").insert({
      actor_id: user.id,
      actor_role: profile?.role ?? null,
      action,
      entity_type: entityType,
      entity_id: entityId,
      metadata,
    });
  } catch {
    // Jangan ganggu alur utama jika tabel audit_logs belum dimigrasi
  }
}
