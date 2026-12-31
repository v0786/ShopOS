-- ==============================================================================
-- S07 (P13/E15): New annual plan versions and industry entitlement registry
-- Additive migration. No existing migrations, tables, or rows are edited.
--
-- Inserts three new annual plan tiers (prices pre-GST, paise as numeric):
--   Essential  ₹1,499.00/yr  -> annual_base_amount 1499.00  (149900 paise)
--   Advance    ₹2,599.00/yr  -> annual_base_amount 2599.00  (259900 paise)
--   Enterprise ₹4,999.00/yr  -> annual_base_amount 4999.00  (499900 paise)
-- All tiers: INR, 18% GST (configurable assumption), exclusive tax treatment,
-- 12-month commitment, annual billing, monthly checkout disabled.
--
-- plan_id values are deliberately distinct from the existing 'enterprise'
-- contract/custom plan so historic plans (free, startup ₹5,988, professional,
-- business, enterprise) are preserved with no repricing.
--
-- Six-industry feature entitlements (grocery, mobile, restaurant, clinic,
-- salon, pharmacy) with features/exclusions/limits per tier. Security and
-- essential compliance features are NEVER paywalled (present on every tier).
--
-- trial_eligible = false for the new annual tiers: new trial access is an open
-- owner policy and must not be enabled without approval. The legacy Startup
-- trial commitment (trial_eligible = true) is preserved untouched.
--
-- Enforcement inherited from 20261211000001_saas_plan_catalog.sql (not edited):
--   - RLS default-deny on plan tables; public read for active plans.
--   - Composite FK subscription_plans(plan_id, current_version) ->
--     subscription_plan_versions(plan_id, version) (deferred, checked at commit).
--   - Plan version immutability trigger rejects non-admin UPDATE/DELETE.
-- The BEGIN/COMMIT block keeps the deferred composite FK satisfied at commit.
-- ==============================================================================

BEGIN;

INSERT INTO public.subscription_plans (plan_id, name, description, display_order, current_version)
VALUES
  ('essential', 'Essential', 'Annual plan for complete safe day-one business operation.', 60, 1),
  ('advance', 'Advance', 'Annual plan with automation, analytics, advanced organisation and growth tooling.', 70, 1),
  ('enterprise_annual', 'Enterprise', 'Annual plan with multi-branch central management, consolidated reporting, advanced approvals and forecasting.', 80, 1)
ON CONFLICT (plan_id) DO NOTHING;

INSERT INTO public.subscription_plan_versions (
  plan_id, version,
  monthly_equivalent_amount, annual_base_amount, monthly_checkout_amount,
  currency, gst_rate, gst_treatment, billing_interval, minimum_commitment_months,
  monthly_checkout_enabled, included_applications,
  feature_entitlements, usage_limits,
  storage_limit_bytes, user_limit, workspace_limit, api_limit,
  support_level, trial_eligible, custom_pricing, created_by
)
VALUES
  (
    'essential', 1,
    124.92, 1499.00, NULL,
    'INR', 18, 'exclusive', 'annual', 12,
    false, ARRAY['core.dashboard'],
    '{"security.data_access":"yes","security.audit_log":"yes","security.tenant_isolation":"yes","compliance.gst_invoicing":"yes","compliance.tax_settings":"yes","core.dashboard":"yes","core.receipts":"yes","core.barcode_scanning":"yes","stock.batch_expiry":"yes","stock.storage_basic":"yes","grocery.pos":"yes","grocery.inventory":"yes","grocery.billing":"yes","grocery.loose_weight_sale":"yes","grocery.wholesale_pricing":"no","grocery.repeat_orders":"limited","grocery.local_delivery":"no","grocery.advanced_reports":"no","grocery.auto_reorder":"no","mobile.serial_imei_tracking":"yes","mobile.device_billing":"yes","mobile.warranty_management":"limited","mobile.repair_job_cards":"no","mobile.exchange_valuation":"no","mobile.financing_emi_tracking":"no","restaurant.menu_modifiers":"yes","restaurant.tables_reservations":"yes","restaurant.kot_kds":"yes","restaurant.qr_ordering":"no","restaurant.split_bills":"limited","restaurant.recipe_costing":"no","clinic.patient_registration":"yes","clinic.appointments_queue":"yes","clinic.consultation_records":"yes","clinic.prescription_records":"limited","clinic.lab_orders":"no","clinic.telemedicine":"no","salon.services_booking":"yes","salon.staff_scheduling":"yes","salon.packages_membership":"limited","salon.retail_consumables":"yes","salon.client_history":"limited","salon.commission_rules":"no","pharmacy.medicine_catalogue":"yes","pharmacy.batch_expiry_dispensing":"yes","pharmacy.prescription_gated_sale":"yes","pharmacy.schedule_register":"limited","pharmacy.cold_storage_logs":"no","pharmacy.batch_recall":"no"}'::jsonb,
    '{"users":3,"workspaces":1,"storage_bytes":null,"api_calls":1000}'::jsonb,
    NULL, 3, 1, 1000, 'standard', false, false, NULL
  ),
  (
    'advance', 1,
    216.58, 2599.00, NULL,
    'INR', 18, 'exclusive', 'annual', 12,
    false, ARRAY['core.dashboard'],
    '{"security.data_access":"yes","security.audit_log":"yes","security.tenant_isolation":"yes","compliance.gst_invoicing":"yes","compliance.tax_settings":"yes","core.dashboard":"yes","core.receipts":"yes","core.barcode_scanning":"yes","stock.batch_expiry":"yes","stock.storage_basic":"yes","grocery.pos":"yes","grocery.inventory":"yes","grocery.billing":"yes","grocery.loose_weight_sale":"yes","grocery.wholesale_pricing":"yes","grocery.repeat_orders":"yes","grocery.local_delivery":"yes","grocery.advanced_reports":"yes","grocery.auto_reorder":"limited","mobile.serial_imei_tracking":"yes","mobile.device_billing":"yes","mobile.warranty_management":"yes","mobile.repair_job_cards":"yes","mobile.exchange_valuation":"limited","mobile.financing_emi_tracking":"limited","restaurant.menu_modifiers":"yes","restaurant.tables_reservations":"yes","restaurant.kot_kds":"yes","restaurant.qr_ordering":"yes","restaurant.split_bills":"yes","restaurant.recipe_costing":"limited","clinic.patient_registration":"yes","clinic.appointments_queue":"yes","clinic.consultation_records":"yes","clinic.prescription_records":"yes","clinic.lab_orders":"limited","clinic.telemedicine":"no","salon.services_booking":"yes","salon.staff_scheduling":"yes","salon.packages_membership":"yes","salon.retail_consumables":"yes","salon.client_history":"yes","salon.commission_rules":"limited","pharmacy.medicine_catalogue":"yes","pharmacy.batch_expiry_dispensing":"yes","pharmacy.prescription_gated_sale":"yes","pharmacy.schedule_register":"yes","pharmacy.cold_storage_logs":"limited","pharmacy.batch_recall":"no"}'::jsonb,
    '{"users":10,"workspaces":3,"storage_bytes":null,"api_calls":10000}'::jsonb,
    NULL, 10, 3, 10000, 'priority', false, false, NULL
  ),
  (
    'enterprise_annual', 1,
    416.58, 4999.00, NULL,
    'INR', 18, 'exclusive', 'annual', 12,
    false, ARRAY['core.dashboard'],
    '{"security.data_access":"yes","security.audit_log":"yes","security.tenant_isolation":"yes","compliance.gst_invoicing":"yes","compliance.tax_settings":"yes","core.dashboard":"yes","core.receipts":"yes","core.barcode_scanning":"yes","stock.batch_expiry":"yes","stock.storage_basic":"yes","grocery.pos":"yes","grocery.inventory":"yes","grocery.billing":"yes","grocery.loose_weight_sale":"yes","grocery.wholesale_pricing":"yes","grocery.repeat_orders":"yes","grocery.local_delivery":"yes","grocery.advanced_reports":"yes","grocery.auto_reorder":"yes","mobile.serial_imei_tracking":"yes","mobile.device_billing":"yes","mobile.warranty_management":"yes","mobile.repair_job_cards":"yes","mobile.exchange_valuation":"yes","mobile.financing_emi_tracking":"yes","restaurant.menu_modifiers":"yes","restaurant.tables_reservations":"yes","restaurant.kot_kds":"yes","restaurant.qr_ordering":"yes","restaurant.split_bills":"yes","restaurant.recipe_costing":"yes","clinic.patient_registration":"yes","clinic.appointments_queue":"yes","clinic.consultation_records":"yes","clinic.prescription_records":"yes","clinic.lab_orders":"yes","clinic.telemedicine":"yes","salon.services_booking":"yes","salon.staff_scheduling":"yes","salon.packages_membership":"yes","salon.retail_consumables":"yes","salon.client_history":"yes","salon.commission_rules":"yes","pharmacy.medicine_catalogue":"yes","pharmacy.batch_expiry_dispensing":"yes","pharmacy.prescription_gated_sale":"yes","pharmacy.schedule_register":"yes","pharmacy.cold_storage_logs":"yes","pharmacy.batch_recall":"yes"}'::jsonb,
    '{"users":null,"workspaces":null,"storage_bytes":null,"api_calls":null}'::jsonb,
    NULL, NULL, NULL, NULL, 'dedicated', false, false, NULL
  )
ON CONFLICT (plan_id, version) DO NOTHING;

COMMIT;
