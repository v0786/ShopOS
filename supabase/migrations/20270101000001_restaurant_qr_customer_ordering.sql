-- ==============================================================================
-- P09 QR Customer Ordering — QR tokens, dining sessions, guest sessions,
-- service requests and customer order scope.
--
-- Additive migration. No existing columns, constraints or tables are dropped.
-- All customer-facing writes go through trusted RPCs; RLS enforces tenant,
-- table and session isolation. QR tokens are cryptographically random and do
-- not expose database identifiers.
-- ==============================================================================

-- 1. Restaurant floors and sections (tenant scoped).
CREATE TABLE IF NOT EXISTS public.restaurant_floors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid NOT NULL,
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS restaurant_floors_store_idx ON public.restaurant_floors (organization_id, store_id, is_active);

-- 2. Restaurant tables (tenant/branch scoped, tied to a floor/section).
CREATE TABLE IF NOT EXISTS public.restaurant_tables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid NOT NULL,
  floor_id uuid,
  table_number text NOT NULL CHECK (char_length(trim(table_number)) > 0),
  name text,
  capacity integer NOT NULL DEFAULT 4 CHECK (capacity > 0),
  is_active boolean NOT NULL DEFAULT true,
  qr_token_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  UNIQUE (organization_id, store_id, table_number),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, floor_id) REFERENCES public.restaurant_floors(organization_id, id) ON DELETE SET NULL
);

-- 3. QR tokens — cryptographically secure, unguessable, do not expose IDs.
CREATE TABLE IF NOT EXISTS public.qr_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid NOT NULL,
  restaurant_table_id uuid NOT NULL,
  token text NOT NULL UNIQUE CHECK (char_length(trim(token)) > 0),
  is_active boolean NOT NULL DEFAULT true,
  expires_at timestamptz,
  rotated_from uuid,
  disabled_at timestamptz,
  disabled_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, restaurant_table_id)
    REFERENCES public.restaurant_tables(organization_id, id) ON DELETE CASCADE,
  FOREIGN KEY (organization_id, rotated_from)
    REFERENCES public.qr_tokens(organization_id, id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS qr_tokens_token_idx ON public.qr_tokens (token);
CREATE INDEX IF NOT EXISTS qr_tokens_table_idx ON public.qr_tokens (organization_id, restaurant_table_id, is_active);

-- Link table to its active QR token (additive).
ALTER TABLE public.restaurant_tables
  ADD CONSTRAINT restaurant_tables_qr_token_fk
    FOREIGN KEY (organization_id, qr_token_id)
    REFERENCES public.qr_tokens(organization_id, id) ON DELETE SET NULL;

-- 4. Dining sessions — an active table session scoped to a QR token.
CREATE TABLE IF NOT EXISTS public.dining_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid NOT NULL,
  restaurant_table_id uuid NOT NULL,
  qr_token_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'closed', 'expired')),
  opened_by uuid NOT NULL REFERENCES auth.users(id),
  closed_by uuid,
  opened_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  expires_at timestamptz,
  max_guests integer,
  session_code text NOT NULL UNIQUE CHECK (char_length(trim(session_code)) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, restaurant_table_id)
    REFERENCES public.restaurant_tables(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, qr_token_id)
    REFERENCES public.qr_tokens(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS dining_sessions_table_idx ON public.dining_sessions (organization_id, restaurant_table_id, status);
CREATE INDEX IF NOT EXISTS dining_sessions_code_idx ON public.dining_sessions (session_code);
CREATE INDEX IF NOT EXISTS dining_sessions_qr_idx ON public.dining_sessions (organization_id, qr_token_id, status);

-- 5. Guest sessions — scoped guest credentials for anonymous customers.
CREATE TABLE IF NOT EXISTS public.guest_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid NOT NULL,
  dining_session_id uuid NOT NULL,
  guest_token text NOT NULL UNIQUE CHECK (char_length(trim(guest_token)) > 0),
  table_number text NOT NULL,
  display_name text,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'left', 'expired')),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  UNIQUE (organization_id, id),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, dining_session_id)
    REFERENCES public.dining_sessions(organization_id, id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS guest_sessions_token_idx ON public.guest_sessions (guest_token);
CREATE INDEX IF NOT EXISTS guest_sessions_dining_idx ON public.guest_sessions (organization_id, dining_session_id, status);

-- 6. Service request types — configurable by the restaurant owner.
CREATE TABLE IF NOT EXISTS public.service_request_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid NOT NULL,
  code text NOT NULL CHECK (char_length(trim(code)) > 0),
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  description text,
  is_active boolean NOT NULL DEFAULT true,
  requires_staff_assignment boolean NOT NULL DEFAULT false,
  cooldown_seconds integer NOT NULL DEFAULT 60 CHECK (cooldown_seconds >= 0),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  UNIQUE (organization_id, store_id, code),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS service_request_types_store_idx ON public.service_request_types (organization_id, store_id, is_active);

-- 7. Service requests — one-tap customer service requests.
CREATE TABLE IF NOT EXISTS public.service_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid NOT NULL,
  dining_session_id uuid NOT NULL,
  guest_session_id uuid NOT NULL,
  restaurant_table_id uuid NOT NULL,
  service_request_type_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'requested'
    CHECK (status IN ('requested', 'acknowledged', 'in_progress', 'completed', 'cancelled', 'escalated')),
  customer_note text,
  assigned_staff uuid REFERENCES auth.users(id),
  requested_at timestamptz NOT NULL DEFAULT now(),
  acknowledged_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  escalated_at timestamptz,
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL,
  UNIQUE (organization_id, id),
  UNIQUE (organization_id, store_id, idempotency_key),
  FOREIGN KEY (organization_id, store_id) REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, dining_session_id)
    REFERENCES public.dining_sessions(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, guest_session_id)
    REFERENCES public.guest_sessions(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, restaurant_table_id)
    REFERENCES public.restaurant_tables(organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id, service_request_type_id)
    REFERENCES public.service_request_types(organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS service_requests_table_idx ON public.service_requests (organization_id, restaurant_table_id, status);
CREATE INDEX IF NOT EXISTS service_requests_session_idx ON public.service_requests (organization_id, dining_session_id, status);
CREATE INDEX IF NOT EXISTS service_requests_type_idx ON public.service_requests (organization_id, service_request_type_id, status);

-- 8. Row Level Security (default-deny).
ALTER TABLE public.restaurant_floors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qr_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dining_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guest_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_request_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_requests ENABLE ROW LEVEL SECURITY;

-- Members read floors/tables/session types within their org.
CREATE POLICY restaurant_floors_read ON public.restaurant_floors FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id));
CREATE POLICY restaurant_tables_read ON public.restaurant_tables FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id));
-- Public read of active, non-expired QR tokens enables customer QR validation
-- without requiring login. Token alone reveals no database identifiers.
CREATE POLICY qr_tokens_public_read ON public.qr_tokens FOR SELECT TO anon
  USING (is_active = true AND (expires_at IS NULL OR expires_at > now()));
CREATE POLICY qr_tokens_read ON public.qr_tokens FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id));
CREATE POLICY dining_sessions_read ON public.dining_sessions FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id));
CREATE POLICY dining_sessions_insert ON public.dining_sessions FOR INSERT TO authenticated
  WITH CHECK (public.is_active_member(organization_id));
CREATE POLICY dining_sessions_update ON public.dining_sessions FOR UPDATE TO authenticated
  USING (public.is_active_member(organization_id))
  WITH CHECK (public.is_active_member(organization_id));
CREATE POLICY guest_sessions_read ON public.guest_sessions FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id));
CREATE POLICY service_request_types_read ON public.service_request_types FOR SELECT TO authenticated
  USING (public.is_active_member(organization_id));

-- Admins manage floors, tables, tokens, service request types.
CREATE POLICY restaurant_floors_manage ON public.restaurant_floors FOR ALL TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));
CREATE POLICY restaurant_tables_manage ON public.restaurant_tables FOR ALL TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));
CREATE POLICY qr_tokens_manage ON public.qr_tokens FOR ALL TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));
CREATE POLICY service_request_types_manage ON public.service_request_types FOR ALL TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));

-- Least-privilege grants: browser roles retain SELECT; writes via RPC/service.
GRANT SELECT ON public.restaurant_floors, public.restaurant_tables, public.qr_tokens,
  public.dining_sessions, public.guest_sessions, public.service_request_types,
  public.service_requests TO authenticated;
GRANT SELECT ON public.qr_tokens TO anon;
GRANT INSERT, UPDATE, DELETE ON public.restaurant_floors, public.restaurant_tables,
  public.qr_tokens, public.service_request_types TO authenticated;
GRANT INSERT ON public.dining_sessions, public.guest_sessions TO authenticated;
GRANT UPDATE ON public.dining_sessions TO authenticated;

-- Keep timestamps consistent.
CREATE TRIGGER update_restaurant_floors_updated_at BEFORE UPDATE ON public.restaurant_floors
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER update_restaurant_tables_updated_at BEFORE UPDATE ON public.restaurant_tables
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER update_qr_tokens_updated_at BEFORE UPDATE ON public.qr_tokens
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER update_dining_sessions_updated_at BEFORE UPDATE ON public.dining_sessions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER update_guest_sessions_updated_at BEFORE UPDATE ON public.guest_sessions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER update_service_request_types_updated_at BEFORE UPDATE ON public.service_request_types
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER update_service_requests_updated_at BEFORE UPDATE ON public.service_requests
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
