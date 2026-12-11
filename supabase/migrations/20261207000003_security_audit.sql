-- ============================================================================
-- MediCore EMR - Tahap 3: Keamanan Lanjutan & Audit Trail
-- ============================================================================

-- 1. Perketat RLS UPDATE pada appointments
-- Transisi ke PHARMACY, PAYMENT, COMPLETED hanya boleh melalui RPC SECURITY DEFINER.
DROP POLICY IF EXISTS "appointments_update_workflow" ON public.appointments;

DROP POLICY IF EXISTS "appointments_update_frontoffice" ON public.appointments;
CREATE POLICY "appointments_update_frontoffice" ON public.appointments
  FOR UPDATE TO authenticated
  USING (
    public.get_my_role() IN ('CLINIC_ADMIN', 'RECEPTIONIST')
    AND status IN ('SCHEDULED', 'WAITING')
  )
  WITH CHECK (
    public.get_my_role() IN ('CLINIC_ADMIN', 'RECEPTIONIST')
    AND status IN ('WAITING', 'CANCELLED')
  );

DROP POLICY IF EXISTS "appointments_update_doctor" ON public.appointments;
CREATE POLICY "appointments_update_doctor" ON public.appointments
  FOR UPDATE TO authenticated
  USING (
    public.get_my_role() = 'DOCTOR'
    AND EXISTS (
      SELECT 1 FROM public.doctors d
      WHERE d.id = doctor_id AND d.user_id = auth.uid()
    )
  )
  WITH CHECK (
    public.get_my_role() = 'DOCTOR'
    AND status IN ('IN_CONSULTATION')
  );

-- 2. Tabel Audit Trail (Append-Only)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES auth.users(id),
  actor_role VARCHAR(30),
  action VARCHAR(60) NOT NULL,
  entity_type VARCHAR(50) NOT NULL,
  entity_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
  ON public.audit_logs (created_at DESC);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT ON public.audit_logs TO authenticated;
GRANT ALL ON public.audit_logs TO service_role;

DROP POLICY IF EXISTS "audit_logs_select_admin" ON public.audit_logs;
CREATE POLICY "audit_logs_select_admin" ON public.audit_logs
  FOR SELECT TO authenticated
  USING (public.get_my_role() = 'CLINIC_ADMIN');

DROP POLICY IF EXISTS "audit_logs_insert_own" ON public.audit_logs;
CREATE POLICY "audit_logs_insert_own" ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (actor_id = auth.uid());
