-- ==============================================================================
-- E17: File and document engine
-- Tenant-scoped file metadata, private storage/access rules, permitted upload
-- validation, and archive/retention policy. No permanent deletion.
-- D-010: owners/admins manage business records; assigned staff access only
-- linked branch records. Preserve export/read access for owners/admins.
-- Additive migration; preserves all existing tables, constraints, and RLS.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Private bucket for tenant business files (metadata + storage RLS).
--    In hosted Supabase storage.buckets is managed; insert is best-effort.
--    In PGlite bootstrap the table exists as a plain table.
-- ------------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'business-files',
  'business-files',
  false,
  10485760,
  ARRAY[
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'text/csv',
    'text/plain',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]
)
ON CONFLICT (id) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 2. file_objects — tenant-scoped document/file metadata (source of truth)
-- ------------------------------------------------------------------------------
CREATE TABLE public.file_objects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  store_id uuid,
  uploaded_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  bucket_id text NOT NULL DEFAULT 'business-files',
  storage_path text NOT NULL CHECK (char_length(trim(storage_path)) > 0),
  original_name text NOT NULL CHECK (char_length(trim(original_name)) > 0),
  mime_type text NOT NULL CHECK (char_length(trim(mime_type)) > 0),
  size_bytes bigint NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 10485760),
  purpose text NOT NULL CHECK (purpose IN (
    'product_image',
    'invoice_document',
    'receipt_document',
    'purchase_document',
    'customer_document',
    'compliance_document',
    'export',
    'other'
  )),
  checksum_sha256 text CHECK (checksum_sha256 IS NULL OR checksum_sha256 ~ '^[a-f0-9]{64}$'),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  retention_policy text NOT NULL DEFAULT 'pending_owner_policy' CHECK (retention_policy IN ('pending_owner_policy', 'legal_hold', 'time_bound')),
  archived_at timestamptz,
  archived_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  archive_reason text CHECK (archive_reason IS NULL OR char_length(trim(archive_reason)) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  UNIQUE (bucket_id, storage_path),
  CONSTRAINT file_objects_store_scope
    FOREIGN KEY (organization_id, store_id)
    REFERENCES public.stores(organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT file_objects_mime_allowed CHECK (mime_type IN (
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'text/csv',
    'text/plain',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  )),
  CONSTRAINT file_objects_archive_fields CHECK (
    (status = 'active' AND archived_at IS NULL AND archived_by IS NULL)
    OR
    (status = 'archived' AND archived_at IS NOT NULL AND archived_by IS NOT NULL)
  ),
  CONSTRAINT file_objects_path_org_prefix CHECK (
    storage_path LIKE (organization_id::text || '/%')
  )
);

CREATE INDEX idx_file_objects_org_created ON public.file_objects (organization_id, created_at DESC);
CREATE INDEX idx_file_objects_org_store ON public.file_objects (organization_id, store_id, created_at DESC);
CREATE INDEX idx_file_objects_org_status ON public.file_objects (organization_id, status, created_at DESC);
CREATE INDEX idx_file_objects_uploaded_by ON public.file_objects (uploaded_by, created_at DESC);

CREATE TRIGGER update_file_objects_updated_at
  BEFORE UPDATE ON public.file_objects
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.file_objects ENABLE ROW LEVEL SECURITY;

-- Owner/admin: full read access within org (including archived) for export/audit.
CREATE POLICY file_objects_select_admin_owner ON public.file_objects
  FOR SELECT TO authenticated
  USING (
    public.has_org_role(organization_id, ARRAY['owner', 'admin'])
    OR public.is_platform_admin()
  );

-- Staff: only linked branch records (store-scoped files for assigned stores).
-- Org-level files (store_id null) are not staff-readable by default (D-010).
CREATE POLICY file_objects_select_staff_assigned_store ON public.file_objects
  FOR SELECT TO authenticated
  USING (
    store_id IS NOT NULL
    AND public.has_org_role(organization_id, ARRAY['staff'])
    AND public.has_store_access(organization_id, store_id)
  );

-- No direct INSERT/UPDATE/DELETE for browser roles; trusted RPCs only.
-- This prevents client-side bypass of validation/retention rules.

REVOKE ALL ON public.file_objects FROM PUBLIC, anon;
GRANT SELECT ON public.file_objects TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.file_objects FROM authenticated;

-- ------------------------------------------------------------------------------
-- 3. Trusted RPC: register_file_object
--    Validates membership/store access and records metadata. Actual bytes are
--    uploaded to private storage using the returned path contract.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.register_file_object(
  p_organization_id uuid,
  p_store_id uuid,
  p_bucket_id text,
  p_storage_path text,
  p_original_name text,
  p_mime_type text,
  p_size_bytes bigint,
  p_purpose text,
  p_checksum_sha256 text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_file_id uuid;
  v_bucket text := coalesce(nullif(trim(p_bucket_id), ''), 'business-files');
  v_path text := trim(p_storage_path);
  v_name text := trim(p_original_name);
  v_mime text := lower(trim(p_mime_type));
  v_purpose text := trim(p_purpose);
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  IF NOT public.is_active_member(p_organization_id) THEN
    RAISE EXCEPTION 'Actor is not an active member of organization' USING ERRCODE = '42501';
  END IF;

  -- D-010: owners/admins manage business records; staff only linked branch records.
  IF public.has_org_role(p_organization_id, ARRAY['owner', 'admin']) THEN
    NULL; -- allowed for org-level or store-scoped files
  ELSIF p_store_id IS NOT NULL
    AND public.has_org_role(p_organization_id, ARRAY['staff'])
    AND public.has_store_access(p_organization_id, p_store_id) THEN
    NULL; -- staff allowed only for assigned branch files
  ELSE
    RAISE EXCEPTION 'Actor does not have permission to register files for this scope' USING ERRCODE = '42501';
  END IF;

  IF v_bucket <> 'business-files' THEN
    RAISE EXCEPTION 'Unsupported storage bucket' USING ERRCODE = '22023';
  END IF;

  IF v_path IS NULL OR v_path = '' THEN
    RAISE EXCEPTION 'Storage path is required' USING ERRCODE = '22023';
  END IF;

  -- Path must be tenant-prefixed to prevent cross-tenant object access.
  IF v_path NOT LIKE (p_organization_id::text || '/%') THEN
    RAISE EXCEPTION 'Storage path must be prefixed with organization_id' USING ERRCODE = '22023';
  END IF;

  -- For store-scoped files, require store id in path prefix after org id.
  IF p_store_id IS NOT NULL AND v_path NOT LIKE (p_organization_id::text || '/' || p_store_id::text || '/%') THEN
    RAISE EXCEPTION 'Store-scoped file path must include store_id after organization_id' USING ERRCODE = '22023';
  END IF;

  IF v_name IS NULL OR v_name = '' THEN
    RAISE EXCEPTION 'Original file name is required' USING ERRCODE = '22023';
  END IF;

  IF p_size_bytes IS NULL OR p_size_bytes <= 0 OR p_size_bytes > 10485760 THEN
    RAISE EXCEPTION 'File size must be between 1 byte and 10 MB' USING ERRCODE = '22023';
  END IF;

  IF v_mime NOT IN (
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'text/csv',
    'text/plain',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ) THEN
    RAISE EXCEPTION 'File MIME type is not permitted' USING ERRCODE = '22023';
  END IF;

  IF v_purpose NOT IN (
    'product_image', 'invoice_document', 'receipt_document', 'purchase_document',
    'customer_document', 'compliance_document', 'export', 'other'
  ) THEN
    RAISE EXCEPTION 'File purpose is not permitted' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.file_objects (
    organization_id, store_id, uploaded_by, bucket_id, storage_path,
    original_name, mime_type, size_bytes, purpose, checksum_sha256, status
  ) VALUES (
    p_organization_id, p_store_id, v_actor, v_bucket, v_path,
    v_name, v_mime, p_size_bytes, v_purpose, nullif(trim(p_checksum_sha256), ''), 'active'
  )
  RETURNING id INTO v_file_id;

  PERFORM public.record_audit_event(
    p_organization_id, p_store_id, v_actor,
    'file_object', v_file_id, 'register',
    NULL,
    jsonb_build_object(
      'bucket_id', v_bucket,
      'storage_path', v_path,
      'original_name', v_name,
      'mime_type', v_mime,
      'size_bytes', p_size_bytes,
      'purpose', v_purpose,
      'status', 'active'
    ),
    'File metadata registered'
  );

  RETURN jsonb_build_object(
    'file_id', v_file_id,
    'organization_id', p_organization_id,
    'store_id', p_store_id,
    'bucket_id', v_bucket,
    'storage_path', v_path,
    'status', 'active'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.register_file_object(uuid,uuid,text,text,text,text,bigint,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_file_object(uuid,uuid,text,text,text,text,bigint,text,text) TO authenticated;

-- ------------------------------------------------------------------------------
-- 4. Trusted RPC: archive_file_object
--    Soft-archives a file (no permanent deletion). Preserves metadata for audit.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.archive_file_object(
  p_organization_id uuid,
  p_file_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_file record;
  v_reason text := nullif(trim(p_reason), '');
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  -- Avoid cross-tenant existence leakage.
  IF NOT (public.is_active_member(p_organization_id) OR public.is_platform_admin()) THEN
    RAISE EXCEPTION 'File not found' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_file
  FROM public.file_objects
  WHERE id = p_file_id AND organization_id = p_organization_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'File not found' USING ERRCODE = '22023';
  END IF;

  -- D-010: owners/admins manage; staff only linked branch records.
  IF public.has_org_role(p_organization_id, ARRAY['owner', 'admin']) OR public.is_platform_admin() THEN
    NULL;
  ELSIF v_file.store_id IS NOT NULL
    AND public.has_org_role(p_organization_id, ARRAY['staff'])
    AND public.has_store_access(p_organization_id, v_file.store_id) THEN
    NULL;
  ELSE
    RAISE EXCEPTION 'Actor does not have permission to archive this file' USING ERRCODE = '42501';
  END IF;

  IF v_file.status = 'archived' THEN
    RETURN jsonb_build_object(
      'file_id', v_file.id,
      'status', 'archived',
      'already_archived', true
    );
  END IF;

  UPDATE public.file_objects
  SET status = 'archived',
      archived_at = now(),
      archived_by = v_actor,
      archive_reason = v_reason,
      updated_at = now()
  WHERE id = p_file_id AND organization_id = p_organization_id;

  PERFORM public.record_audit_event(
    p_organization_id, v_file.store_id, v_actor,
    'file_object', v_file.id, 'archive',
    jsonb_build_object('status', v_file.status),
    jsonb_build_object('status', 'archived', 'archive_reason', v_reason),
    coalesce(v_reason, 'File archived (retention policy pending)')
  );

  RETURN jsonb_build_object(
    'file_id', v_file.id,
    'status', 'archived',
    'already_archived', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.archive_file_object(uuid,uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.archive_file_object(uuid,uuid,text) TO authenticated;

-- ------------------------------------------------------------------------------
-- 5. Private storage access rules (storage.objects)
--    Access is based on tenant-scoped file_objects metadata. The storage path
--    must map to a registered file row in the same organization.
--    Owners/admins retain read/export access; staff only linked branch records.
-- ------------------------------------------------------------------------------
-- Note: storage.objects RLS is enabled by bootstrap/Supabase. Policies are
-- additive and scoped to the business-files bucket.

CREATE POLICY business_files_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'business-files'
    AND EXISTS (
      SELECT 1
      FROM public.file_objects f
      WHERE f.bucket_id = storage.objects.bucket_id
        AND f.storage_path = storage.objects.name
        AND (
          public.has_org_role(f.organization_id, ARRAY['owner', 'admin'])
          OR public.is_platform_admin()
          OR (
            f.store_id IS NOT NULL
            AND f.status = 'active'
            AND public.has_org_role(f.organization_id, ARRAY['staff'])
            AND public.has_store_access(f.organization_id, f.store_id)
          )
        )
    )
  );

CREATE POLICY business_files_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'business-files'
    AND EXISTS (
      SELECT 1
      FROM public.file_objects f
      WHERE f.bucket_id = storage.objects.bucket_id
        AND f.storage_path = storage.objects.name
        AND f.status = 'active'
        AND (
          public.has_org_role(f.organization_id, ARRAY['owner', 'admin'])
          OR (
            f.store_id IS NOT NULL
            AND public.has_org_role(f.organization_id, ARRAY['staff'])
            AND public.has_store_access(f.organization_id, f.store_id)
          )
        )
    )
  );

-- No UPDATE/DELETE policies for storage.objects in business-files bucket.
-- Archive is handled via file_objects metadata; physical deletion is a separate
-- retention-policy action (not enabled in Phase 0).
