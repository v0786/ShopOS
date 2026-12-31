# SQL authority and migration index

Baseline: 8c5d0e16e355ddd8e7134e0e3e6c3839c69a31a9. Ordered migration source occurrences, not live database state. Later migrations may replace functions/policies or revoke grants. Always inspect the last definition and its full body, constraints, grants, and caller. Regex inventory covers public tables/functions/policies, RLS enable statements and explicit grants/revokes; dynamic SQL, multi-statement bodies, overloads and implicit privileges require manual review.

## [20261013000001_phase1_foundation_and_multitenancy.sql](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql)

- [L11](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L11) — `CREATE OR REPLACE FUNCTION auth.uid()`
- [L23](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L23) — `CREATE TABLE IF NOT EXISTS auth.users`
- [L30](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L30) — `CREATE OR REPLACE FUNCTION public.handle_updated_at()`
- [L41](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L41) — `CREATE TABLE IF NOT EXISTS public.profiles`
- [L55](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L55) — `CREATE TABLE IF NOT EXISTS public.organizations`
- [L70](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L70) — `CREATE TABLE IF NOT EXISTS public.organization_memberships`
- [L90](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L90) — `CREATE TABLE IF NOT EXISTS public.stores`
- [L112](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L112) — `CREATE TABLE IF NOT EXISTS public.store_assignments`
- [L129](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L129) — `CREATE TABLE IF NOT EXISTS public.platform_admins`
- [L140](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L140) — `CREATE OR REPLACE FUNCTION public.is_platform_admin()`
- [L154](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L154) — `CREATE OR REPLACE FUNCTION public.is_active_member(org_id uuid)`
- [L170](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L170) — `CREATE OR REPLACE FUNCTION public.has_org_role(org_id uuid, allowed_roles text[])`
- [L187](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L187) — `CREATE OR REPLACE FUNCTION public.has_store_access(org_id uuid, str_id uuid)`
- [L216](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L216) — `CREATE OR REPLACE FUNCTION public.create_organization_with_store( p_org_name text, p_org_slug text, p_store_name text, p_store_code text, p_store_address text DEFAULT NULL, p_store_phone text DEFAULT NULL )`
- [L297](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L297) — `ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;`
- [L298](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L298) — `ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;`
- [L299](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L299) — `ALTER TABLE public.organization_memberships ENABLE ROW LEVEL SECURITY;`
- [L300](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L300) — `ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;`
- [L301](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L301) — `ALTER TABLE public.store_assignments ENABLE ROW LEVEL SECURITY;`
- [L302](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L302) — `ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;`
- [L305](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L305) — `CREATE POLICY "profiles_select_own_or_admin" ON public.profiles FOR SELECT TO authenticated USING (id = auth.uid() OR public.is_platform_admin());`
- [L310](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L310) — `CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = auth.uid());`
- [L315](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L315) — `CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());`
- [L322](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L322) — `CREATE POLICY "organizations_select_active_member_or_platform_admin" ON public.organizations FOR SELECT TO authenticated USING (public.is_active_member(id) OR public.is_platform_admin());`
- [L327](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L327) — `CREATE POLICY "organizations_update_owner_or_admin" ON public.organizations FOR UPDATE TO authenticated USING (public.has_org_role(id, ARRAY['owner', 'admin'])) WITH CHECK (public.has_org_role(id, ARRAY['owner', 'admin']));`
- [L334](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L334) — `CREATE POLICY "memberships_select_active_member_or_platform_admin" ON public.organization_memberships FOR SELECT TO authenticated USING (public.is_active_member(organization_id) OR public.is_platform_admin());`
- [L339](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L339) — `CREATE POLICY "memberships_insert_owner_or_admin" ON public.organization_memberships FOR INSERT TO authenticated WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));`
- [L344](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L344) — `CREATE POLICY "memberships_update_owner_or_admin" ON public.organization_memberships FOR UPDATE TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner', 'admin'])) WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));`
- [L350](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L350) — `CREATE POLICY "memberships_delete_owner" ON public.organization_memberships FOR DELETE TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner']));`
- [L356](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L356) — `CREATE POLICY "stores_select_assigned_or_admin" ON public.stores FOR SELECT TO authenticated USING (public.has_store_access(organization_id, id) OR public.is_platform_admin());`
- [L361](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L361) — `CREATE POLICY "stores_insert_owner_or_admin" ON public.stores FOR INSERT TO authenticated WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));`
- [L366](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L366) — `CREATE POLICY "stores_update_owner_or_admin" ON public.stores FOR UPDATE TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner', 'admin'])) WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));`
- [L372](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L372) — `CREATE POLICY "stores_delete_owner" ON public.stores FOR DELETE TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner']));`
- [L378](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L378) — `CREATE POLICY "store_assignments_select_active_member_or_platform_admin" ON public.store_assignments FOR SELECT TO authenticated USING (public.is_active_member(organization_id) OR public.is_platform_admin());`
- [L383](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L383) — `CREATE POLICY "store_assignments_insert_owner_or_admin" ON public.store_assignments FOR INSERT TO authenticated WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));`
- [L388](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L388) — `CREATE POLICY "store_assignments_delete_owner_or_admin" ON public.store_assignments FOR DELETE TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']));`
- [L394](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L394) — `CREATE POLICY "platform_admins_select_self" ON public.platform_admins FOR SELECT TO authenticated USING (user_id = auth.uid());`
- [L403](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L403) — `GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;`
- [L404](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L404) — `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;`
- [L405](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L405) — `GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;`
- [L408](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L408) — `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;`
- [L409](../../supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql#L409) — `REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;`

## [20261209000001_business_trials.sql](../../supabase/migrations/20261209000001_business_trials.sql)

- [L2](../../supabase/migrations/20261209000001_business_trials.sql#L2) — `CREATE TABLE IF NOT EXISTS public.organization_subscriptions`
- [L18](../../supabase/migrations/20261209000001_business_trials.sql#L18) — `CREATE OR REPLACE FUNCTION public.start_organization_trial()`
- [L36](../../supabase/migrations/20261209000001_business_trials.sql#L36) — `ALTER TABLE public.organization_subscriptions ENABLE ROW LEVEL SECURITY;`
- [L38](../../supabase/migrations/20261209000001_business_trials.sql#L38) — `CREATE POLICY "organization_members_read_subscription" ON public.organization_subscriptions FOR SELECT TO authenticated USING (public.is_active_member(organization_id) OR public.is_platform_admin());`
- [L42](../../supabase/migrations/20261209000001_business_trials.sql#L42) — `CREATE POLICY "platform_admin_manage_subscriptions" ON public.organization_subscriptions FOR UPDATE TO authenticated USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());`
- [L47](../../supabase/migrations/20261209000001_business_trials.sql#L47) — `GRANT SELECT ON public.organization_subscriptions TO authenticated;`
- [L48](../../supabase/migrations/20261209000001_business_trials.sql#L48) — `GRANT UPDATE ON public.organization_subscriptions TO authenticated;`

## [20261210000002_business_records_and_inventory.sql](../../supabase/migrations/20261210000002_business_records_and_inventory.sql)

- [L4](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L4) — `CREATE TABLE public.organization_business_settings`
- [L22](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L22) — `CREATE TABLE public.products`
- [L51](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L51) — `CREATE TABLE public.customers`
- [L67](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L67) — `CREATE TABLE public.suppliers`
- [L82](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L82) — `CREATE TABLE public.store_inventory`
- [L98](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L98) — `CREATE TABLE public.stock_receipts`
- [L121](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L121) — `CREATE TABLE public.stock_receipt_lines`
- [L137](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L137) — `CREATE TABLE public.inventory_units`
- [L158](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L158) — `CREATE TABLE public.stock_movements`
- [L175](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L175) — `CREATE TABLE public.sales`
- [L205](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L205) — `CREATE TABLE public.sale_lines`
- [L224](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L224) — `CREATE TABLE public.sale_payments`
- [L239](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L239) — `ALTER TABLE public.organization_business_settings ENABLE ROW LEVEL SECURITY;`
- [L240](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L240) — `ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;`
- [L241](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L241) — `ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;`
- [L242](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L242) — `ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;`
- [L243](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L243) — `ALTER TABLE public.store_inventory ENABLE ROW LEVEL SECURITY;`
- [L244](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L244) — `ALTER TABLE public.stock_receipts ENABLE ROW LEVEL SECURITY;`
- [L245](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L245) — `ALTER TABLE public.stock_receipt_lines ENABLE ROW LEVEL SECURITY;`
- [L246](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L246) — `ALTER TABLE public.inventory_units ENABLE ROW LEVEL SECURITY;`
- [L247](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L247) — `ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;`
- [L248](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L248) — `ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;`
- [L249](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L249) — `ALTER TABLE public.sale_lines ENABLE ROW LEVEL SECURITY;`
- [L250](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L250) — `ALTER TABLE public.sale_payments ENABLE ROW LEVEL SECURITY;`
- [L252](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L252) — `CREATE POLICY "members_read_business_settings" ON public.organization_business_settings FOR SELECT TO authenticated USING (public.is_active_member(organization_id));`
- [L254](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L254) — `CREATE POLICY "owners_manage_business_settings" ON public.organization_business_settings FOR ALL TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner','admin'])) WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin']));`
- [L258](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L258) — `CREATE POLICY "members_read_products" ON public.products FOR SELECT TO authenticated USING (public.is_active_member(organization_id));`
- [L260](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L260) — `CREATE POLICY "admins_manage_products" ON public.products FOR INSERT TO authenticated WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin']));`
- [L262](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L262) — `CREATE POLICY "admins_update_products" ON public.products FOR UPDATE TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner','admin'])) WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin']));`
- [L265](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L265) — `CREATE POLICY "owners_delete_products" ON public.products FOR DELETE TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner']));`
- [L268](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L268) — `CREATE POLICY "members_read_customers" ON public.customers FOR SELECT TO authenticated USING (public.is_active_member(organization_id));`
- [L270](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L270) — `CREATE POLICY "store_users_create_customers" ON public.customers FOR INSERT TO authenticated WITH CHECK (public.is_active_member(organization_id));`
- [L272](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L272) — `CREATE POLICY "store_users_update_customers" ON public.customers FOR UPDATE TO authenticated USING (public.is_active_member(organization_id)) WITH CHECK (public.is_active_member(organization_id));`
- [L275](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L275) — `CREATE POLICY "admins_delete_customers" ON public.customers FOR DELETE TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner','admin']));`
- [L278](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L278) — `CREATE POLICY "members_read_suppliers" ON public.suppliers FOR SELECT TO authenticated USING (public.is_active_member(organization_id));`
- [L280](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L280) — `CREATE POLICY "admins_manage_suppliers" ON public.suppliers FOR ALL TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner','admin'])) WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin']));`
- [L284](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L284) — `CREATE POLICY "assigned_users_read_store_inventory" ON public.store_inventory FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));`
- [L286](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L286) — `CREATE POLICY "assigned_users_read_stock_receipts" ON public.stock_receipts FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));`
- [L288](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L288) — `CREATE POLICY "assigned_users_read_receipt_lines" ON public.stock_receipt_lines FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));`
- [L290](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L290) — `CREATE POLICY "assigned_users_read_inventory_units" ON public.inventory_units FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));`
- [L292](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L292) — `CREATE POLICY "assigned_users_read_stock_movements" ON public.stock_movements FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));`
- [L294](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L294) — `CREATE POLICY "assigned_users_read_sales" ON public.sales FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));`
- [L296](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L296) — `CREATE POLICY "assigned_users_read_sale_lines" ON public.sale_lines FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));`
- [L298](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L298) — `CREATE POLICY "assigned_users_read_sale_payments" ON public.sale_payments FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));`
- [L301](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L301) — `REVOKE ALL ON TABLE public.organization_business_settings, public.products, public.customers, public.suppliers, public.store_inventory, public.stock_receipts, public.stock_receipt_lines, public.inventory_units, public.stock_movements, public.sales, public.sale_lines, public.sale_payments FROM anon, authenticated;`
- [L306](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L306) — `GRANT SELECT ON TABLE public.organization_business_settings, public.products, public.customers, public.suppliers, public.store_inventory, public.stock_receipts, public.stock_receipt_lines, public.inventory_units, public.stock_movements, public.sales, public.sale_lines, public.sale_payments TO authenticated;`
- [L311](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L311) — `GRANT INSERT, UPDATE, DELETE ON TABLE public.products, public.customers, public.suppliers TO authenticated;`
- [L312](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L312) — `GRANT UPDATE ON TABLE public.organization_business_settings TO authenticated;`
- [L329](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L329) — `CREATE OR REPLACE FUNCTION public.prevent_stock_movement_mutation()`
- [L337](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L337) — `REVOKE ALL ON FUNCTION public.prevent_stock_movement_mutation() FROM PUBLIC, anon, authenticated;`
- [L340](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L340) — `CREATE OR REPLACE FUNCTION public.create_product( p_organization_id uuid, p_name text, p_sku text, p_barcode text, p_brand text, p_model text, p_variant text, p_description text, p_unit text, p_hsn text, p_is_taxable boolean, p_gst_rate numeric, p_tracks_imei boolean, p_tracks_serial boolean, p_selling_price numeric, p_purchase_price numeric )`
- [L382](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L382) — `REVOKE ALL ON FUNCTION public.create_product(uuid,text,text,text,text,text,text,text,text,text,boolean,numeric,boolean,boolean,numeric,numeric) FROM PUBLIC, anon;`
- [L383](../../supabase/migrations/20261210000002_business_records_and_inventory.sql#L383) — `GRANT EXECUTE ON FUNCTION public.create_product(uuid,text,text,text,text,text,text,text,text,text,boolean,numeric,boolean,boolean,numeric,numeric) TO authenticated;`

## [20261211000001_saas_plan_catalog.sql](../../supabase/migrations/20261211000001_saas_plan_catalog.sql)

- [L3](../../supabase/migrations/20261211000001_saas_plan_catalog.sql#L3) — `CREATE TABLE public.subscription_plans`
- [L14](../../supabase/migrations/20261211000001_saas_plan_catalog.sql#L14) — `CREATE TABLE public.subscription_plan_versions`
- [L50](../../supabase/migrations/20261211000001_saas_plan_catalog.sql#L50) — `CREATE TABLE public.subscription_admin_audit`
- [L61](../../supabase/migrations/20261211000001_saas_plan_catalog.sql#L61) — `ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;`
- [L62](../../supabase/migrations/20261211000001_saas_plan_catalog.sql#L62) — `ALTER TABLE public.subscription_plan_versions ENABLE ROW LEVEL SECURITY;`
- [L63](../../supabase/migrations/20261211000001_saas_plan_catalog.sql#L63) — `ALTER TABLE public.subscription_admin_audit ENABLE ROW LEVEL SECURITY;`
- [L65](../../supabase/migrations/20261211000001_saas_plan_catalog.sql#L65) — `CREATE POLICY "public_read_active_subscription_plans" ON public.subscription_plans FOR SELECT TO anon, authenticated USING (is_active OR public.is_platform_admin());`
- [L67](../../supabase/migrations/20261211000001_saas_plan_catalog.sql#L67) — `CREATE POLICY "public_read_active_subscription_plan_versions" ON public.subscription_plan_versions FOR SELECT TO anon, authenticated USING (EXISTS ( SELECT 1 FROM public.subscription_plans plan WHERE plan.plan_id = subscription_plan_versions.plan_id AND (plan.is_active OR public.is_platform_admin()) AND (plan.current_version = subscription_plan_versions.version OR public.is_platform_admin()) ));`
- [L75](../../supabase/migrations/20261211000001_saas_plan_catalog.sql#L75) — `CREATE POLICY "platform_admin_read_subscription_audit" ON public.subscription_admin_audit FOR SELECT TO authenticated USING (public.is_platform_admin());`
- [L78](../../supabase/migrations/20261211000001_saas_plan_catalog.sql#L78) — `REVOKE ALL ON TABLE public.subscription_plans, public.subscription_plan_versions, public.subscription_admin_audit FROM anon, authenticated;`
- [L80](../../supabase/migrations/20261211000001_saas_plan_catalog.sql#L80) — `GRANT SELECT ON TABLE public.subscription_plans, public.subscription_plan_versions TO anon, authenticated;`
- [L81](../../supabase/migrations/20261211000001_saas_plan_catalog.sql#L81) — `GRANT SELECT ON TABLE public.subscription_admin_audit TO authenticated;`
- [L83](../../supabase/migrations/20261211000001_saas_plan_catalog.sql#L83) — `CREATE OR REPLACE FUNCTION public.publish_subscription_plan(p_plan jsonb)`
- [L239](../../supabase/migrations/20261211000001_saas_plan_catalog.sql#L239) — `REVOKE ALL ON FUNCTION public.publish_subscription_plan(jsonb) FROM PUBLIC, anon;`
- [L240](../../supabase/migrations/20261211000001_saas_plan_catalog.sql#L240) — `GRANT EXECUTE ON FUNCTION public.publish_subscription_plan(jsonb) TO authenticated;`
- [L242](../../supabase/migrations/20261211000001_saas_plan_catalog.sql#L242) — `CREATE OR REPLACE FUNCTION public.protect_subscription_plan_history()`
- [L257](../../supabase/migrations/20261211000001_saas_plan_catalog.sql#L257) — `REVOKE ALL ON FUNCTION public.protect_subscription_plan_history() FROM PUBLIC, anon, authenticated;`

## [20261215000002_three_month_business_trials.sql](../../supabase/migrations/20261215000002_three_month_business_trials.sql)


## [20261223000001_shared_transaction_audit_infrastructure.sql](../../supabase/migrations/20261223000001_shared_transaction_audit_infrastructure.sql)

- [L13](../../supabase/migrations/20261223000001_shared_transaction_audit_infrastructure.sql#L13) — `CREATE TABLE IF NOT EXISTS public.stock_movements`
- [L42](../../supabase/migrations/20261223000001_shared_transaction_audit_infrastructure.sql#L42) — `ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;`
- [L44](../../supabase/migrations/20261223000001_shared_transaction_audit_infrastructure.sql#L44) — `CREATE POLICY stock_movements_select_member ON public.stock_movements FOR SELECT TO authenticated USING (public.is_active_member(organization_id) OR public.is_platform_admin());`
- [L61](../../supabase/migrations/20261223000001_shared_transaction_audit_infrastructure.sql#L61) — `CREATE TABLE IF NOT EXISTS public.audit_events`
- [L80](../../supabase/migrations/20261223000001_shared_transaction_audit_infrastructure.sql#L80) — `ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;`
- [L82](../../supabase/migrations/20261223000001_shared_transaction_audit_infrastructure.sql#L82) — `CREATE POLICY audit_events_select_member ON public.audit_events FOR SELECT TO authenticated USING ( (organization_id IS NULL AND public.is_platform_admin()) OR (organization_id IS NOT NULL AND public.is_active_member(organization_id)) OR public.is_platform_admin() );`
- [L100](../../supabase/migrations/20261223000001_shared_transaction_audit_infrastructure.sql#L100) — `CREATE OR REPLACE FUNCTION public.with_advisory_lock( p_lock_key bigint, p_proc text, p_args jsonb DEFAULT '{}'::jsonb )`
- [L132](../../supabase/migrations/20261223000001_shared_transaction_audit_infrastructure.sql#L132) — `REVOKE ALL ON FUNCTION public.with_advisory_lock(bigint, text, jsonb) FROM PUBLIC, anon;`
- [L133](../../supabase/migrations/20261223000001_shared_transaction_audit_infrastructure.sql#L133) — `GRANT EXECUTE ON FUNCTION public.with_advisory_lock(bigint, text, jsonb) TO authenticated;`
- [L138](../../supabase/migrations/20261223000001_shared_transaction_audit_infrastructure.sql#L138) — `CREATE OR REPLACE FUNCTION public.record_audit_event( p_organization_id uuid, p_store_id uuid, p_actor_id uuid, p_entity_type text, p_entity_id uuid, p_action text, p_change_before jsonb DEFAULT NULL, p_change_after jsonb DEFAULT NULL, p_reason text DEFAULT NULL )`
- [L180](../../supabase/migrations/20261223000001_shared_transaction_audit_infrastructure.sql#L180) — `REVOKE ALL ON FUNCTION public.record_audit_event(uuid,uuid,uuid,text,uuid,text,jsonb,jsonb,text) FROM PUBLIC, anon;`
- [L181](../../supabase/migrations/20261223000001_shared_transaction_audit_infrastructure.sql#L181) — `GRANT EXECUTE ON FUNCTION public.record_audit_event(uuid,uuid,uuid,text,uuid,text,jsonb,jsonb,text) TO authenticated;`
- [L186](../../supabase/migrations/20261223000001_shared_transaction_audit_infrastructure.sql#L186) — `GRANT SELECT ON public.stock_movements TO authenticated;`
- [L187](../../supabase/migrations/20261223000001_shared_transaction_audit_infrastructure.sql#L187) — `GRANT SELECT ON public.audit_events TO authenticated;`
- [L188](../../supabase/migrations/20261223000001_shared_transaction_audit_infrastructure.sql#L188) — `REVOKE INSERT, UPDATE, DELETE ON public.stock_movements FROM authenticated;`
- [L189](../../supabase/migrations/20261223000001_shared_transaction_audit_infrastructure.sql#L189) — `REVOKE INSERT, UPDATE, DELETE ON public.audit_events FROM authenticated;`
- [L190](../../supabase/migrations/20261223000001_shared_transaction_audit_infrastructure.sql#L190) — `REVOKE ALL ON public.stock_movements FROM anon;`
- [L191](../../supabase/migrations/20261223000001_shared_transaction_audit_infrastructure.sql#L191) — `REVOKE ALL ON public.audit_events FROM anon;`

## [20261224000001_stock_ledger_and_movements_rpcs.sql](../../supabase/migrations/20261224000001_stock_ledger_and_movements_rpcs.sql)

- [L24](../../supabase/migrations/20261224000001_stock_ledger_and_movements_rpcs.sql#L24) — `CREATE OR REPLACE FUNCTION public.post_stock_receipt( p_organization_id uuid, p_store_id uuid, p_supplier_name text, p_invoice_number text, p_invoice_date date, p_intake_method text, p_idempotency_key uuid, p_request_hash text, p_lines jsonb )`
- [L152](../../supabase/migrations/20261224000001_stock_ledger_and_movements_rpcs.sql#L152) — `REVOKE ALL ON FUNCTION public.post_stock_receipt(uuid,uuid,text,text,date,text,uuid,text,jsonb) FROM PUBLIC, anon;`
- [L153](../../supabase/migrations/20261224000001_stock_ledger_and_movements_rpcs.sql#L153) — `GRANT EXECUTE ON FUNCTION public.post_stock_receipt(uuid,uuid,text,text,date,text,uuid,text,jsonb) TO authenticated;`
- [L158](../../supabase/migrations/20261224000001_stock_ledger_and_movements_rpcs.sql#L158) — `CREATE OR REPLACE FUNCTION public.post_stock_adjustment( p_organization_id uuid, p_store_id uuid, p_product_id uuid, p_quantity_delta numeric(14,4), p_reason text, p_source_type text, p_source_id uuid )`
- [L252](../../supabase/migrations/20261224000001_stock_ledger_and_movements_rpcs.sql#L252) — `REVOKE ALL ON FUNCTION public.post_stock_adjustment(uuid,uuid,uuid,numeric,text,text,uuid) FROM PUBLIC, anon;`
- [L253](../../supabase/migrations/20261224000001_stock_ledger_and_movements_rpcs.sql#L253) — `GRANT EXECUTE ON FUNCTION public.post_stock_adjustment(uuid,uuid,uuid,numeric,text,text,uuid) TO authenticated;`
- [L258](../../supabase/migrations/20261224000001_stock_ledger_and_movements_rpcs.sql#L258) — `CREATE OR REPLACE FUNCTION public.post_stock_transfer( p_organization_id uuid, p_source_store_id uuid, p_dest_store_id uuid, p_product_id uuid, p_quantity numeric(14,4), p_reason text )`
- [L387](../../supabase/migrations/20261224000001_stock_ledger_and_movements_rpcs.sql#L387) — `REVOKE ALL ON FUNCTION public.post_stock_transfer(uuid,uuid,uuid,uuid,numeric,text) FROM PUBLIC, anon;`
- [L388](../../supabase/migrations/20261224000001_stock_ledger_and_movements_rpcs.sql#L388) — `GRANT EXECUTE ON FUNCTION public.post_stock_transfer(uuid,uuid,uuid,uuid,numeric,text) TO authenticated;`
- [L392](../../supabase/migrations/20261224000001_stock_ledger_and_movements_rpcs.sql#L392) — `GRANT SELECT ON public.stock_receipts TO authenticated;`
- [L393](../../supabase/migrations/20261224000001_stock_ledger_and_movements_rpcs.sql#L393) — `GRANT SELECT ON public.stock_receipt_lines TO authenticated;`
- [L394](../../supabase/migrations/20261224000001_stock_ledger_and_movements_rpcs.sql#L394) — `GRANT SELECT ON public.inventory_units TO authenticated;`
- [L395](../../supabase/migrations/20261224000001_stock_ledger_and_movements_rpcs.sql#L395) — `GRANT SELECT ON public.store_inventory TO authenticated;`
- [L396](../../supabase/migrations/20261224000001_stock_ledger_and_movements_rpcs.sql#L396) — `GRANT SELECT ON public.stock_movements TO authenticated;`

## [20261224000002_inventory_policies_and_reconciliation.sql](../../supabase/migrations/20261224000002_inventory_policies_and_reconciliation.sql)

- [L49](../../supabase/migrations/20261224000002_inventory_policies_and_reconciliation.sql#L49) — `CREATE OR REPLACE FUNCTION public.create_inventory_unit( p_organization_id uuid, p_store_id uuid, p_product_id uuid, p_receipt_line_id uuid, p_imei text, p_serial_number text, p_batch_number text, p_expiry_date date, p_cost_basis numeric(14,4) )`
- [L116](../../supabase/migrations/20261224000002_inventory_policies_and_reconciliation.sql#L116) — `REVOKE ALL ON FUNCTION public.create_inventory_unit(uuid,uuid,uuid,uuid,text,text,text,date,numeric) FROM PUBLIC, anon;`
- [L117](../../supabase/migrations/20261224000002_inventory_policies_and_reconciliation.sql#L117) — `GRANT EXECUTE ON FUNCTION public.create_inventory_unit(uuid,uuid,uuid,uuid,text,text,text,date,numeric) TO authenticated;`
- [L122](../../supabase/migrations/20261224000002_inventory_policies_and_reconciliation.sql#L122) — `CREATE OR REPLACE FUNCTION public.reserve_inventory_units( p_organization_id uuid, p_store_id uuid, p_product_id uuid, p_unit_ids uuid[], p_reservation_id uuid, p_reason text )`
- [L203](../../supabase/migrations/20261224000002_inventory_policies_and_reconciliation.sql#L203) — `REVOKE ALL ON FUNCTION public.reserve_inventory_units(uuid,uuid,uuid,uuid[],uuid,text) FROM PUBLIC, anon;`
- [L204](../../supabase/migrations/20261224000002_inventory_policies_and_reconciliation.sql#L204) — `GRANT EXECUTE ON FUNCTION public.reserve_inventory_units(uuid,uuid,uuid,uuid[],uuid,text) TO authenticated;`
- [L209](../../supabase/migrations/20261224000002_inventory_policies_and_reconciliation.sql#L209) — `CREATE OR REPLACE FUNCTION public.release_inventory_units( p_organization_id uuid, p_store_id uuid, p_reservation_id uuid, p_reason text )`
- [L264](../../supabase/migrations/20261224000002_inventory_policies_and_reconciliation.sql#L264) — `REVOKE ALL ON FUNCTION public.release_inventory_units(uuid,uuid,uuid,text) FROM PUBLIC, anon;`
- [L265](../../supabase/migrations/20261224000002_inventory_policies_and_reconciliation.sql#L265) — `GRANT EXECUTE ON FUNCTION public.release_inventory_units(uuid,uuid,uuid,text) TO authenticated;`
- [L270](../../supabase/migrations/20261224000002_inventory_policies_and_reconciliation.sql#L270) — `CREATE OR REPLACE FUNCTION public.get_expiring_stock( p_organization_id uuid, p_store_id uuid, p_days_ahead integer )`
- [L304](../../supabase/migrations/20261224000002_inventory_policies_and_reconciliation.sql#L304) — `REVOKE ALL ON FUNCTION public.get_expiring_stock(uuid,uuid,integer) FROM PUBLIC, anon;`
- [L305](../../supabase/migrations/20261224000002_inventory_policies_and_reconciliation.sql#L305) — `GRANT EXECUTE ON FUNCTION public.get_expiring_stock(uuid,uuid,integer) TO authenticated;`
- [L310](../../supabase/migrations/20261224000002_inventory_policies_and_reconciliation.sql#L310) — `CREATE OR REPLACE FUNCTION public.get_reorder_alerts( p_organization_id uuid, p_store_id uuid )`
- [L345](../../supabase/migrations/20261224000002_inventory_policies_and_reconciliation.sql#L345) — `REVOKE ALL ON FUNCTION public.get_reorder_alerts(uuid,uuid) FROM PUBLIC, anon;`
- [L346](../../supabase/migrations/20261224000002_inventory_policies_and_reconciliation.sql#L346) — `GRANT EXECUTE ON FUNCTION public.get_reorder_alerts(uuid,uuid) TO authenticated;`
- [L350](../../supabase/migrations/20261224000002_inventory_policies_and_reconciliation.sql#L350) — `GRANT SELECT ON public.inventory_units TO authenticated;`
- [L351](../../supabase/migrations/20261224000002_inventory_policies_and_reconciliation.sql#L351) — `GRANT SELECT ON public.store_inventory TO authenticated;`

## [20261225000001_invoice_tax_engine.sql](../../supabase/migrations/20261225000001_invoice_tax_engine.sql)

- [L15](../../supabase/migrations/20261225000001_invoice_tax_engine.sql#L15) — `CREATE TABLE public.sale_invoices`
- [L50](../../supabase/migrations/20261225000001_invoice_tax_engine.sql#L50) — `CREATE OR REPLACE FUNCTION public.calculate_line_tax( p_unit_price numeric, p_quantity numeric, p_discount_percent numeric DEFAULT 0, p_gst_rate numeric DEFAULT 0, p_is_intra_state boolean DEFAULT true, p_price_tax_mode text DEFAULT 'exclusive' )`
- [L130](../../supabase/migrations/20261225000001_invoice_tax_engine.sql#L130) — `REVOKE ALL ON FUNCTION public.calculate_line_tax(numeric,numeric,numeric,numeric,boolean,text) FROM PUBLIC, anon;`
- [L131](../../supabase/migrations/20261225000001_invoice_tax_engine.sql#L131) — `GRANT EXECUTE ON FUNCTION public.calculate_line_tax(numeric,numeric,numeric,numeric,boolean,text) TO authenticated, anon;`
- [L135](../../supabase/migrations/20261225000001_invoice_tax_engine.sql#L135) — `CREATE OR REPLACE FUNCTION public.next_invoice_number( p_organization_id uuid, p_store_id uuid, p_invoice_date date DEFAULT CURRENT_DATE )`
- [L216](../../supabase/migrations/20261225000001_invoice_tax_engine.sql#L216) — `REVOKE ALL ON FUNCTION public.next_invoice_number(uuid,uuid,date) FROM PUBLIC, anon;`
- [L217](../../supabase/migrations/20261225000001_invoice_tax_engine.sql#L217) — `GRANT EXECUTE ON FUNCTION public.next_invoice_number(uuid,uuid,date) TO authenticated;`
- [L220](../../supabase/migrations/20261225000001_invoice_tax_engine.sql#L220) — `ALTER TABLE public.sale_invoices ENABLE ROW LEVEL SECURITY;`
- [L222](../../supabase/migrations/20261225000001_invoice_tax_engine.sql#L222) — `CREATE POLICY "members_read_sale_invoices" ON public.sale_invoices FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());`
- [L229](../../supabase/migrations/20261225000001_invoice_tax_engine.sql#L229) — `GRANT SELECT ON public.sale_invoices TO authenticated;`
- [L230](../../supabase/migrations/20261225000001_invoice_tax_engine.sql#L230) — `GRANT INSERT ON public.sales TO authenticated;`
- [L233](../../supabase/migrations/20261225000001_invoice_tax_engine.sql#L233) — `CREATE POLICY "members_create_sales" ON public.sales FOR INSERT TO authenticated WITH CHECK (public.has_store_access(organization_id, store_id));`

## [20261226000001_cart_and_sale_contract.sql](../../supabase/migrations/20261226000001_cart_and_sale_contract.sql)

- [L24](../../supabase/migrations/20261226000001_cart_and_sale_contract.sql#L24) — `CREATE OR REPLACE FUNCTION public.post_sale( p_organization_id uuid, p_store_id uuid, p_customer_id uuid, p_customer_name_snapshot text, p_customer_phone_snapshot text, p_customer_address_snapshot text, p_customer_state_code_snapshot text, p_customer_gstin_snapshot text, p_idempotency_key uuid, p_request_hash text, p_payment_method text, p_lines jsonb )`
- [L368](../../supabase/migrations/20261226000001_cart_and_sale_contract.sql#L368) — `REVOKE ALL ON FUNCTION public.post_sale(uuid,uuid,uuid,text,text,text,text,text,uuid,text,text,jsonb) FROM PUBLIC, anon;`
- [L369](../../supabase/migrations/20261226000001_cart_and_sale_contract.sql#L369) — `GRANT EXECUTE ON FUNCTION public.post_sale(uuid,uuid,uuid,text,text,text,text,text,uuid,text,text,jsonb) TO authenticated;`

## [20261226000002_crm_customer_ledger_primitives.sql](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql)

- [L75](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L75) — `CREATE TABLE IF NOT EXISTS public.customer_ledger_entries`
- [L104](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L104) — `ALTER TABLE public.customer_ledger_entries ENABLE ROW LEVEL SECURITY;`
- [L107](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L107) — `CREATE OR REPLACE FUNCTION public.prevent_customer_ledger_mutation()`
- [L119](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L119) — `REVOKE ALL ON FUNCTION public.prevent_customer_ledger_mutation() FROM PUBLIC, anon, authenticated;`
- [L127](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L127) — `DROP POLICY IF EXISTS "members_read_customers" ON public.customers;`
- [L128](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L128) — `DROP POLICY IF EXISTS "store_users_create_customers" ON public.customers;`
- [L129](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L129) — `DROP POLICY IF EXISTS "store_users_update_customers" ON public.customers;`
- [L130](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L130) — `DROP POLICY IF EXISTS "admins_delete_customers" ON public.customers;`
- [L131](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L131) — `DROP POLICY IF EXISTS "owners_admins_manage_customers" ON public.customers;`
- [L132](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L132) — `DROP POLICY IF EXISTS "owners_admins_read_customers" ON public.customers;`
- [L133](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L133) — `DROP POLICY IF EXISTS "staff_read_assigned_branch_customers" ON public.customers;`
- [L134](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L134) — `DROP POLICY IF EXISTS "staff_insert_assigned_branch_customers" ON public.customers;`
- [L135](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L135) — `DROP POLICY IF EXISTS "staff_update_assigned_branch_customers" ON public.customers;`
- [L137](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L137) — `CREATE POLICY "owners_admins_read_customers" ON public.customers FOR SELECT TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']));`
- [L141](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L141) — `CREATE POLICY "owners_admins_insert_customers" ON public.customers FOR INSERT TO authenticated WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));`
- [L145](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L145) — `CREATE POLICY "owners_admins_update_customers" ON public.customers FOR UPDATE TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner', 'admin'])) WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));`
- [L152](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L152) — `CREATE POLICY "staff_read_assigned_branch_customers" ON public.customers FOR SELECT TO authenticated USING ( store_id IS NOT NULL AND public.has_store_access(organization_id, store_id) );`
- [L159](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L159) — `CREATE POLICY "staff_insert_assigned_branch_customers" ON public.customers FOR INSERT TO authenticated WITH CHECK ( store_id IS NOT NULL AND public.has_store_access(organization_id, store_id) AND public.is_active_member(organization_id) );`
- [L167](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L167) — `CREATE POLICY "staff_update_assigned_branch_customers" ON public.customers FOR UPDATE TO authenticated USING ( store_id IS NOT NULL AND public.has_store_access(organization_id, store_id) ) WITH CHECK ( store_id IS NOT NULL AND public.has_store_access(organization_id, store_id) AND public.is_active_member(organization_id) );`
- [L180](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L180) — `DROP POLICY IF EXISTS "owners_admins_read_customer_ledger" ON public.customer_ledger_entries;`
- [L181](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L181) — `DROP POLICY IF EXISTS "staff_read_assigned_branch_customer_ledger" ON public.customer_ledger_entries;`
- [L183](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L183) — `CREATE POLICY "owners_admins_read_customer_ledger" ON public.customer_ledger_entries FOR SELECT TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']));`
- [L187](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L187) — `CREATE POLICY "staff_read_assigned_branch_customer_ledger" ON public.customer_ledger_entries FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));`
- [L191](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L191) — `REVOKE ALL ON TABLE public.customers FROM anon, authenticated;`
- [L192](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L192) — `GRANT SELECT, INSERT, UPDATE ON TABLE public.customers TO authenticated;`
- [L195](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L195) — `REVOKE ALL ON TABLE public.customer_ledger_entries FROM anon, authenticated;`
- [L196](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L196) — `GRANT SELECT ON TABLE public.customer_ledger_entries TO authenticated;`
- [L202](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L202) — `CREATE OR REPLACE FUNCTION public.upsert_customer( p_organization_id uuid, p_store_id uuid, p_customer_id uuid DEFAULT NULL, p_name text DEFAULT NULL, p_phone text DEFAULT '', p_email text DEFAULT '', p_address text DEFAULT '', p_state_code text DEFAULT '', p_gstin text DEFAULT '', p_credit_limit numeric DEFAULT NULL, p_notes text DEFAULT '' )`
- [L326](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L326) — `REVOKE ALL ON FUNCTION public.upsert_customer(uuid,uuid,uuid,text,text,text,text,text,text,numeric,text) FROM PUBLIC, anon;`
- [L327](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L327) — `GRANT EXECUTE ON FUNCTION public.upsert_customer(uuid,uuid,uuid,text,text,text,text,text,text,numeric,text) TO authenticated;`
- [L332](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L332) — `CREATE OR REPLACE FUNCTION public.archive_customer( p_organization_id uuid, p_customer_id uuid, p_reason text DEFAULT NULL )`
- [L388](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L388) — `REVOKE ALL ON FUNCTION public.archive_customer(uuid,uuid,text) FROM PUBLIC, anon;`
- [L389](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L389) — `GRANT EXECUTE ON FUNCTION public.archive_customer(uuid,uuid,text) TO authenticated;`
- [L401](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L401) — `CREATE OR REPLACE FUNCTION public.post_customer_ledger_entry( p_organization_id uuid, p_store_id uuid, p_customer_id uuid, p_entry_type text, p_amount_signed numeric, p_idempotency_key uuid, p_reference_type text DEFAULT NULL, p_reference_id uuid DEFAULT NULL, p_note text DEFAULT '' )`
- [L535](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L535) — `REVOKE ALL ON FUNCTION public.post_customer_ledger_entry(uuid,uuid,uuid,text,numeric,uuid,text,uuid,text) FROM PUBLIC, anon;`
- [L536](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L536) — `GRANT EXECUTE ON FUNCTION public.post_customer_ledger_entry(uuid,uuid,uuid,text,numeric,uuid,text,uuid,text) TO authenticated;`
- [L542](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L542) — `CREATE OR REPLACE FUNCTION public.get_customer_balance( p_organization_id uuid, p_customer_id uuid )`
- [L583](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L583) — `REVOKE ALL ON FUNCTION public.get_customer_balance(uuid,uuid) FROM PUBLIC, anon;`
- [L584](../../supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql#L584) — `GRANT EXECUTE ON FUNCTION public.get_customer_balance(uuid,uuid) TO authenticated;`

## [20261226000003_file_document_engine.sql](../../supabase/migrations/20261226000003_file_document_engine.sql)

- [L36](../../supabase/migrations/20261226000003_file_document_engine.sql#L36) — `CREATE TABLE public.file_objects`
- [L98](../../supabase/migrations/20261226000003_file_document_engine.sql#L98) — `ALTER TABLE public.file_objects ENABLE ROW LEVEL SECURITY;`
- [L101](../../supabase/migrations/20261226000003_file_document_engine.sql#L101) — `CREATE POLICY file_objects_select_admin_owner ON public.file_objects FOR SELECT TO authenticated USING ( public.has_org_role(organization_id, ARRAY['owner', 'admin']) OR public.is_platform_admin() );`
- [L110](../../supabase/migrations/20261226000003_file_document_engine.sql#L110) — `CREATE POLICY file_objects_select_staff_assigned_store ON public.file_objects FOR SELECT TO authenticated USING ( store_id IS NOT NULL AND public.has_org_role(organization_id, ARRAY['staff']) AND public.has_store_access(organization_id, store_id) );`
- [L121](../../supabase/migrations/20261226000003_file_document_engine.sql#L121) — `REVOKE ALL ON public.file_objects FROM PUBLIC, anon;`
- [L122](../../supabase/migrations/20261226000003_file_document_engine.sql#L122) — `GRANT SELECT ON public.file_objects TO authenticated;`
- [L123](../../supabase/migrations/20261226000003_file_document_engine.sql#L123) — `REVOKE INSERT, UPDATE, DELETE ON public.file_objects FROM authenticated;`
- [L130](../../supabase/migrations/20261226000003_file_document_engine.sql#L130) — `CREATE OR REPLACE FUNCTION public.register_file_object( p_organization_id uuid, p_store_id uuid, p_bucket_id text, p_storage_path text, p_original_name text, p_mime_type text, p_size_bytes bigint, p_purpose text, p_checksum_sha256 text DEFAULT NULL )`
- [L255](../../supabase/migrations/20261226000003_file_document_engine.sql#L255) — `REVOKE ALL ON FUNCTION public.register_file_object(uuid,uuid,text,text,text,text,bigint,text,text) FROM PUBLIC, anon;`
- [L256](../../supabase/migrations/20261226000003_file_document_engine.sql#L256) — `GRANT EXECUTE ON FUNCTION public.register_file_object(uuid,uuid,text,text,text,text,bigint,text,text) TO authenticated;`
- [L262](../../supabase/migrations/20261226000003_file_document_engine.sql#L262) — `CREATE OR REPLACE FUNCTION public.archive_file_object( p_organization_id uuid, p_file_id uuid, p_reason text DEFAULT NULL )`
- [L338](../../supabase/migrations/20261226000003_file_document_engine.sql#L338) — `REVOKE ALL ON FUNCTION public.archive_file_object(uuid,uuid,text) FROM PUBLIC, anon;`
- [L339](../../supabase/migrations/20261226000003_file_document_engine.sql#L339) — `GRANT EXECUTE ON FUNCTION public.archive_file_object(uuid,uuid,text) TO authenticated;`
- [L350](../../supabase/migrations/20261226000003_file_document_engine.sql#L350) — `CREATE POLICY business_files_select ON storage.objects FOR SELECT TO authenticated USING ( bucket_id = 'business-files' AND EXISTS ( SELECT 1 FROM public.file_objects f WHERE f.bucket_id = storage.objects.bucket_id AND f.storage_path = storage.objects.name AND ( public.has_org_role(f.organization_id, ARRAY['owner', 'admin']) OR public.is_platform_admin() OR ( f.store_id IS NOT NULL AND f.status = 'active' AND public.has_org_role(f.organization_id, ARRAY['staff']) AND public.has_store_access(f.organization_id, f.store_id) ) ) ) );`
- [L372](../../supabase/migrations/20261226000003_file_document_engine.sql#L372) — `CREATE POLICY business_files_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK ( bucket_id = 'business-files' AND EXISTS ( SELECT 1 FROM public.file_objects f WHERE f.bucket_id = storage.objects.bucket_id AND f.storage_path = storage.objects.name AND f.status = 'active' AND ( public.has_org_role(f.organization_id, ARRAY['owner', 'admin']) OR ( f.store_id IS NOT NULL AND public.has_org_role(f.organization_id, ARRAY['staff']) AND public.has_store_access(f.organization_id, f.store_id) ) ) ) );`

## [20261226000004_tender_payment_allocation_contract.sql](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql)

- [L37](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L37) — `CREATE TABLE IF NOT EXISTS public.payment_tenders`
- [L71](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L71) — `ALTER TABLE public.payment_tenders ENABLE ROW LEVEL SECURITY;`
- [L76](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L76) — `CREATE TABLE IF NOT EXISTS public.payment_allocations`
- [L108](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L108) — `ALTER TABLE public.payment_allocations ENABLE ROW LEVEL SECURITY;`
- [L111](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L111) — `CREATE OR REPLACE FUNCTION public.enforce_payment_allocation_integrity()`
- [L167](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L167) — `REVOKE ALL ON FUNCTION public.enforce_payment_allocation_integrity() FROM PUBLIC, anon, authenticated;`
- [L172](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L172) — `CREATE TABLE IF NOT EXISTS public.payment_allocation_requests`
- [L188](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L188) — `ALTER TABLE public.payment_allocation_requests ENABLE ROW LEVEL SECURITY;`
- [L193](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L193) — `DROP POLICY IF EXISTS "owners_admins_read_payment_tenders" ON public.payment_tenders;`
- [L194](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L194) — `DROP POLICY IF EXISTS "staff_read_assigned_payment_tenders" ON public.payment_tenders;`
- [L195](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L195) — `CREATE POLICY "owners_admins_read_payment_tenders" ON public.payment_tenders FOR SELECT TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']));`
- [L198](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L198) — `CREATE POLICY "staff_read_assigned_payment_tenders" ON public.payment_tenders FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));`
- [L202](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L202) — `DROP POLICY IF EXISTS "owners_admins_read_payment_allocations" ON public.payment_allocations;`
- [L203](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L203) — `DROP POLICY IF EXISTS "staff_read_assigned_payment_allocations" ON public.payment_allocations;`
- [L204](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L204) — `CREATE POLICY "owners_admins_read_payment_allocations" ON public.payment_allocations FOR SELECT TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']));`
- [L207](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L207) — `CREATE POLICY "staff_read_assigned_payment_allocations" ON public.payment_allocations FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));`
- [L211](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L211) — `DROP POLICY IF EXISTS "owners_admins_read_payment_requests" ON public.payment_allocation_requests;`
- [L212](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L212) — `DROP POLICY IF EXISTS "staff_read_assigned_payment_requests" ON public.payment_allocation_requests;`
- [L213](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L213) — `CREATE POLICY "owners_admins_read_payment_requests" ON public.payment_allocation_requests FOR SELECT TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']));`
- [L216](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L216) — `CREATE POLICY "staff_read_assigned_payment_requests" ON public.payment_allocation_requests FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));`
- [L220](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L220) — `REVOKE ALL ON TABLE public.payment_tenders FROM anon, authenticated;`
- [L221](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L221) — `REVOKE ALL ON TABLE public.payment_allocations FROM anon, authenticated;`
- [L222](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L222) — `REVOKE ALL ON TABLE public.payment_allocation_requests FROM anon, authenticated;`
- [L223](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L223) — `GRANT SELECT ON TABLE public.payment_tenders TO authenticated;`
- [L224](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L224) — `GRANT SELECT ON TABLE public.payment_allocations TO authenticated;`
- [L225](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L225) — `GRANT SELECT ON TABLE public.payment_allocation_requests TO authenticated;`
- [L232](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L232) — `CREATE OR REPLACE FUNCTION public.get_sale_payment_summary( p_organization_id uuid, p_sale_id uuid )`
- [L288](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L288) — `REVOKE ALL ON FUNCTION public.get_sale_payment_summary(uuid,uuid) FROM PUBLIC, anon;`
- [L289](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L289) — `GRANT EXECUTE ON FUNCTION public.get_sale_payment_summary(uuid,uuid) TO authenticated;`
- [L300](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L300) — `CREATE OR REPLACE FUNCTION public.record_sale_tenders( p_organization_id uuid, p_store_id uuid, p_sale_id uuid, p_request_idempotency_key uuid, p_tenders jsonb, p_note text DEFAULT '' )`
- [L571](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L571) — `REVOKE ALL ON FUNCTION public.record_sale_tenders(uuid,uuid,uuid,uuid,jsonb,text) FROM PUBLIC, anon;`
- [L572](../../supabase/migrations/20261226000004_tender_payment_allocation_contract.sql#L572) — `GRANT EXECUTE ON FUNCTION public.record_sale_tenders(uuid,uuid,uuid,uuid,jsonb,text) TO authenticated;`

## [20261226000005_supplier_purchasing_engine.sql](../../supabase/migrations/20261226000005_supplier_purchasing_engine.sql)

- [L39](../../supabase/migrations/20261226000005_supplier_purchasing_engine.sql#L39) — `CREATE TABLE IF NOT EXISTS public.supplier_ledger_entries`
- [L67](../../supabase/migrations/20261226000005_supplier_purchasing_engine.sql#L67) — `ALTER TABLE public.supplier_ledger_entries ENABLE ROW LEVEL SECURITY;`
- [L69](../../supabase/migrations/20261226000005_supplier_purchasing_engine.sql#L69) — `CREATE OR REPLACE FUNCTION public.prevent_supplier_ledger_mutation()`
- [L81](../../supabase/migrations/20261226000005_supplier_purchasing_engine.sql#L81) — `REVOKE ALL ON FUNCTION public.prevent_supplier_ledger_mutation() FROM PUBLIC, anon, authenticated;`
- [L86](../../supabase/migrations/20261226000005_supplier_purchasing_engine.sql#L86) — `CREATE TABLE IF NOT EXISTS public.purchase_returns`
- [L118](../../supabase/migrations/20261226000005_supplier_purchasing_engine.sql#L118) — `CREATE TABLE IF NOT EXISTS public.purchase_return_lines`
- [L146](../../supabase/migrations/20261226000005_supplier_purchasing_engine.sql#L146) — `ALTER TABLE public.purchase_returns ENABLE ROW LEVEL SECURITY;`
- [L147](../../supabase/migrations/20261226000005_supplier_purchasing_engine.sql#L147) — `ALTER TABLE public.purchase_return_lines ENABLE ROW LEVEL SECURITY;`

## [20261226000007_notifications_communication.sql](../../supabase/migrations/20261226000007_notifications_communication.sql)

- [L12](../../supabase/migrations/20261226000007_notifications_communication.sql#L12) — `CREATE TABLE IF NOT EXISTS public.notification_templates`
- [L43](../../supabase/migrations/20261226000007_notifications_communication.sql#L43) — `ALTER TABLE public.notification_templates ENABLE ROW LEVEL SECURITY;`
- [L45](../../supabase/migrations/20261226000007_notifications_communication.sql#L45) — `CREATE POLICY notification_templates_select_admin_owner ON public.notification_templates FOR SELECT TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']));`
- [L49](../../supabase/migrations/20261226000007_notifications_communication.sql#L49) — `CREATE POLICY notification_templates_select_staff_assigned_store ON public.notification_templates FOR SELECT TO authenticated USING ( store_id IS NOT NULL AND public.has_org_role(organization_id, ARRAY['staff']) AND public.has_store_access(organization_id, store_id) );`
- [L57](../../supabase/migrations/20261226000007_notifications_communication.sql#L57) — `CREATE POLICY notification_templates_insert_admin_owner ON public.notification_templates FOR INSERT TO authenticated WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));`
- [L61](../../supabase/migrations/20261226000007_notifications_communication.sql#L61) — `CREATE POLICY notification_templates_update_admin_owner ON public.notification_templates FOR UPDATE TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner', 'admin'])) WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));`
- [L68](../../supabase/migrations/20261226000007_notifications_communication.sql#L68) — `REVOKE ALL ON TABLE public.notification_templates FROM PUBLIC, anon;`
- [L69](../../supabase/migrations/20261226000007_notifications_communication.sql#L69) — `GRANT SELECT, INSERT, UPDATE ON TABLE public.notification_templates TO authenticated;`
- [L70](../../supabase/migrations/20261226000007_notifications_communication.sql#L70) — `REVOKE DELETE ON TABLE public.notification_templates FROM authenticated;`
- [L75](../../supabase/migrations/20261226000007_notifications_communication.sql#L75) — `CREATE TABLE IF NOT EXISTS public.notification_consents`
- [L104](../../supabase/migrations/20261226000007_notifications_communication.sql#L104) — `ALTER TABLE public.notification_consents ENABLE ROW LEVEL SECURITY;`
- [L106](../../supabase/migrations/20261226000007_notifications_communication.sql#L106) — `CREATE POLICY notification_consents_select_admin_owner ON public.notification_consents FOR SELECT TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']));`
- [L110](../../supabase/migrations/20261226000007_notifications_communication.sql#L110) — `CREATE POLICY notification_consents_select_staff_assigned_store ON public.notification_consents FOR SELECT TO authenticated USING ( public.has_org_role(organization_id, ARRAY['staff']) AND public.has_store_access(organization_id, store_id) );`
- [L119](../../supabase/migrations/20261226000007_notifications_communication.sql#L119) — `REVOKE ALL ON TABLE public.notification_consents FROM PUBLIC, anon;`
- [L120](../../supabase/migrations/20261226000007_notifications_communication.sql#L120) — `GRANT SELECT ON TABLE public.notification_consents TO authenticated;`
- [L125](../../supabase/migrations/20261226000007_notifications_communication.sql#L125) — `CREATE TABLE IF NOT EXISTS public.notification_outbox`
- [L174](../../supabase/migrations/20261226000007_notifications_communication.sql#L174) — `ALTER TABLE public.notification_outbox ENABLE ROW LEVEL SECURITY;`
- [L176](../../supabase/migrations/20261226000007_notifications_communication.sql#L176) — `CREATE POLICY notification_outbox_select_admin_owner ON public.notification_outbox FOR SELECT TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']));`
- [L180](../../supabase/migrations/20261226000007_notifications_communication.sql#L180) — `CREATE POLICY notification_outbox_select_staff_assigned_store ON public.notification_outbox FOR SELECT TO authenticated USING ( public.has_org_role(organization_id, ARRAY['staff']) AND public.has_store_access(organization_id, store_id) );`
- [L189](../../supabase/migrations/20261226000007_notifications_communication.sql#L189) — `REVOKE ALL ON TABLE public.notification_outbox FROM PUBLIC, anon;`
- [L190](../../supabase/migrations/20261226000007_notifications_communication.sql#L190) — `GRANT SELECT ON TABLE public.notification_outbox TO authenticated;`
- [L196](../../supabase/migrations/20261226000007_notifications_communication.sql#L196) — `CREATE OR REPLACE FUNCTION public.can_manage_notification_scope( p_organization_id uuid, p_store_id uuid )`
- [L216](../../supabase/migrations/20261226000007_notifications_communication.sql#L216) — `REVOKE ALL ON FUNCTION public.can_manage_notification_scope(uuid, uuid) FROM PUBLIC, anon;`
- [L217](../../supabase/migrations/20261226000007_notifications_communication.sql#L217) — `GRANT EXECUTE ON FUNCTION public.can_manage_notification_scope(uuid, uuid) TO authenticated;`
- [L222](../../supabase/migrations/20261226000007_notifications_communication.sql#L222) — `CREATE OR REPLACE FUNCTION public.record_notification_consent( p_organization_id uuid, p_store_id uuid, p_channel text, p_recipient_address text, p_consent_status text, p_source text DEFAULT 'manual', p_reason text DEFAULT NULL )`
- [L298](../../supabase/migrations/20261226000007_notifications_communication.sql#L298) — `REVOKE ALL ON FUNCTION public.record_notification_consent(uuid, uuid, text, text, text, text, text) FROM PUBLIC, anon;`
- [L299](../../supabase/migrations/20261226000007_notifications_communication.sql#L299) — `GRANT EXECUTE ON FUNCTION public.record_notification_consent(uuid, uuid, text, text, text, text, text) TO authenticated;`
- [L305](../../supabase/migrations/20261226000007_notifications_communication.sql#L305) — `CREATE OR REPLACE FUNCTION public.enqueue_notification_outbox( p_organization_id uuid, p_store_id uuid, p_channel text, p_recipient_address text, p_payload jsonb, p_dedupe_key text, p_idempotency_key uuid, p_template_id uuid DEFAULT NULL, p_provider text DEFAULT 'sandbox', p_max_attempts integer DEFAULT 3 )`
- [L449](../../supabase/migrations/20261226000007_notifications_communication.sql#L449) — `REVOKE ALL ON FUNCTION public.enqueue_notification_outbox(uuid, uuid, text, text, jsonb, text, uuid, uuid, text, integer) FROM PUBLIC, anon;`
- [L450](../../supabase/migrations/20261226000007_notifications_communication.sql#L450) — `GRANT EXECUTE ON FUNCTION public.enqueue_notification_outbox(uuid, uuid, text, text, jsonb, text, uuid, uuid, text, integer) TO authenticated;`
- [L455](../../supabase/migrations/20261226000007_notifications_communication.sql#L455) — `CREATE OR REPLACE FUNCTION public.mark_notification_sent( p_organization_id uuid, p_store_id uuid, p_outbox_id uuid, p_provider_message_id text DEFAULT NULL )`
- [L529](../../supabase/migrations/20261226000007_notifications_communication.sql#L529) — `REVOKE ALL ON FUNCTION public.mark_notification_sent(uuid, uuid, uuid, text) FROM PUBLIC, anon;`
- [L530](../../supabase/migrations/20261226000007_notifications_communication.sql#L530) — `GRANT EXECUTE ON FUNCTION public.mark_notification_sent(uuid, uuid, uuid, text) TO authenticated;`
- [L535](../../supabase/migrations/20261226000007_notifications_communication.sql#L535) — `CREATE OR REPLACE FUNCTION public.mark_notification_failed( p_organization_id uuid, p_store_id uuid, p_outbox_id uuid, p_error text DEFAULT NULL, p_retry boolean DEFAULT true, p_retry_delay_seconds integer DEFAULT 60 )`
- [L627](../../supabase/migrations/20261226000007_notifications_communication.sql#L627) — `REVOKE ALL ON FUNCTION public.mark_notification_failed(uuid, uuid, uuid, text, boolean, integer) FROM PUBLIC, anon;`
- [L628](../../supabase/migrations/20261226000007_notifications_communication.sql#L628) — `GRANT EXECUTE ON FUNCTION public.mark_notification_failed(uuid, uuid, uuid, text, boolean, integer) TO authenticated;`
- [L633](../../supabase/migrations/20261226000007_notifications_communication.sql#L633) — `CREATE OR REPLACE FUNCTION public.cancel_notification_outbox( p_organization_id uuid, p_store_id uuid, p_outbox_id uuid, p_reason text DEFAULT NULL )`
- [L691](../../supabase/migrations/20261226000007_notifications_communication.sql#L691) — `REVOKE ALL ON FUNCTION public.cancel_notification_outbox(uuid, uuid, uuid, text) FROM PUBLIC, anon;`
- [L692](../../supabase/migrations/20261226000007_notifications_communication.sql#L692) — `GRANT EXECUTE ON FUNCTION public.cancel_notification_outbox(uuid, uuid, uuid, text) TO authenticated;`
- [L700](../../supabase/migrations/20261226000007_notifications_communication.sql#L700) — `CREATE OR REPLACE FUNCTION public.mark_notification_sent( p_organization_id uuid, p_store_id uuid, p_outbox_id uuid, p_provider_message_id text DEFAULT NULL )`
- [L768](../../supabase/migrations/20261226000007_notifications_communication.sql#L768) — `REVOKE ALL ON FUNCTION public.mark_notification_sent(uuid, uuid, uuid, text) FROM PUBLIC, anon;`
- [L769](../../supabase/migrations/20261226000007_notifications_communication.sql#L769) — `GRANT EXECUTE ON FUNCTION public.mark_notification_sent(uuid, uuid, uuid, text) TO authenticated;`

## [20261227000001_secure_audit.sql](../../supabase/migrations/20261227000001_secure_audit.sql)

- [L7](../../supabase/migrations/20261227000001_secure_audit.sql#L7) — `CREATE OR REPLACE FUNCTION public.prevent_audit_event_mutation()`
- [L24](../../supabase/migrations/20261227000001_secure_audit.sql#L24) — `REVOKE ALL ON FUNCTION public.prevent_audit_event_mutation() FROM PUBLIC, anon, authenticated;`
- [L28](../../supabase/migrations/20261227000001_secure_audit.sql#L28) — `REVOKE ALL ON FUNCTION public.record_audit_event(uuid,uuid,uuid,text,uuid,text,jsonb,jsonb,text) FROM PUBLIC, anon, authenticated;`
- [L31](../../supabase/migrations/20261227000001_secure_audit.sql#L31) — `CREATE OR REPLACE FUNCTION public.append_audit_event( p_organization_id uuid, p_store_id uuid, p_entity_type text, p_entity_id uuid, p_action text, p_change_before jsonb DEFAULT NULL, p_change_after jsonb DEFAULT NULL, p_reason text DEFAULT NULL, p_actor_id uuid DEFAULT NULL )`
- [L75](../../supabase/migrations/20261227000001_secure_audit.sql#L75) — `REVOKE ALL ON FUNCTION public.append_audit_event(uuid,uuid,text,uuid,text,jsonb,jsonb,text,uuid) FROM PUBLIC, anon, authenticated;`
- [L77](../../supabase/migrations/20261227000001_secure_audit.sql#L77) — `REVOKE ALL ON FUNCTION public.with_advisory_lock(bigint,text,jsonb) FROM PUBLIC, anon, authenticated;`

## [20261227000002_entitlements_and_tax_settings.sql](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql)

- [L20](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L20) — `REVOKE ALL ON TABLE public.organization_subscriptions FROM PUBLIC, anon, authenticated;`
- [L21](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L21) — `GRANT SELECT ON TABLE public.organization_subscriptions TO authenticated;`
- [L22](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L22) — `GRANT UPDATE ON TABLE public.organization_subscriptions TO authenticated;`
- [L33](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L33) — `CREATE OR REPLACE FUNCTION public.get_organization_access_state(p_organization_id uuid)`
- [L101](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L101) — `REVOKE ALL ON FUNCTION public.get_organization_access_state(uuid) FROM PUBLIC, anon;`
- [L102](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L102) — `GRANT EXECUTE ON FUNCTION public.get_organization_access_state(uuid) TO authenticated;`
- [L105](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L105) — `CREATE OR REPLACE FUNCTION public.has_workspace_entitlement( p_organization_id uuid, p_feature_key text )`
- [L156](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L156) — `REVOKE ALL ON FUNCTION public.has_workspace_entitlement(uuid, text) FROM PUBLIC, anon;`
- [L157](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L157) — `GRANT EXECUTE ON FUNCTION public.has_workspace_entitlement(uuid, text) TO authenticated;`
- [L161](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L161) — `CREATE OR REPLACE FUNCTION public.require_workspace_access( p_organization_id uuid, p_store_id uuid, p_capability text, p_allowed_roles text[] DEFAULT NULL )`
- [L190](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L190) — `REVOKE ALL ON FUNCTION public.require_workspace_access(uuid,uuid,text,text[]) FROM PUBLIC, anon, authenticated;`
- [L193](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L193) — `CREATE OR REPLACE FUNCTION public.get_workspace_access(p_organization_id uuid, p_store_id uuid)`
- [L219](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L219) — `REVOKE ALL ON FUNCTION public.get_workspace_access(uuid,uuid) FROM PUBLIC, anon;`
- [L220](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L220) — `GRANT EXECUTE ON FUNCTION public.get_workspace_access(uuid,uuid) TO authenticated;`
- [L223](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L223) — `CREATE TABLE IF NOT EXISTS public.measurement_units`
- [L246](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L246) — `ALTER TABLE public.measurement_units ENABLE ROW LEVEL SECURITY;`
- [L247](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L247) — `CREATE POLICY measurement_units_public_read ON public.measurement_units FOR SELECT TO authenticated USING (is_active = true);`
- [L250](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L250) — `REVOKE ALL ON TABLE public.measurement_units FROM PUBLIC, anon, authenticated;`
- [L251](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L251) — `GRANT SELECT ON TABLE public.measurement_units TO authenticated;`
- [L265](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L265) — `CREATE OR REPLACE FUNCTION public.set_business_settings( p_organization_id uuid, p_shop_name text, p_legal_name text DEFAULT '', p_gstin text DEFAULT '', p_address text DEFAULT '', p_phone text DEFAULT '', p_email text DEFAULT '', p_state_code text DEFAULT '', p_invoice_prefix text DEFAULT 'INV', p_price_tax_mode text DEFAULT NULL, p_tax_enabled boolean DEFAULT false, p_credit_policy_enabled boolean DEFAULT false )`
- [L350](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L350) — `REVOKE ALL ON FUNCTION public.set_business_settings(uuid,text,text,text,text,text,text,text,text,text,boolean,boolean) FROM PUBLIC, anon;`
- [L351](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L351) — `GRANT EXECUTE ON FUNCTION public.set_business_settings(uuid,text,text,text,text,text,text,text,text,text,boolean,boolean) TO authenticated;`
- [L354](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L354) — `CREATE TABLE IF NOT EXISTS public.document_sequences`
- [L365](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L365) — `ALTER TABLE public.document_sequences ENABLE ROW LEVEL SECURITY;`
- [L366](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L366) — `CREATE POLICY document_sequences_admin_read ON public.document_sequences FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());`
- [L369](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L369) — `REVOKE ALL ON TABLE public.document_sequences FROM PUBLIC, anon, authenticated;`
- [L370](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L370) — `GRANT SELECT ON TABLE public.document_sequences TO authenticated;`
- [L373](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L373) — `CREATE OR REPLACE FUNCTION public.current_fiscal_year(p_at timestamptz DEFAULT now())`
- [L388](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L388) — `CREATE OR REPLACE FUNCTION public.next_document_number( p_organization_id uuid, p_store_id uuid, p_document_type text, p_prefix text DEFAULT NULL )`
- [L429](../../supabase/migrations/20261227000002_entitlements_and_tax_settings.sql#L429) — `REVOKE ALL ON FUNCTION public.next_document_number(uuid,uuid,text,text) FROM PUBLIC, anon, authenticated;`

## [20261227000003_stock_ledger_posting_rpc.sql](../../supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql)

- [L17](../../supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql#L17) — `DROP POLICY IF EXISTS stock_movements_select_member ON public.stock_movements;`
- [L18](../../supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql#L18) — `DROP POLICY IF EXISTS assigned_users_read_stock_movements ON public.stock_movements;`
- [L19](../../supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql#L19) — `CREATE POLICY stock_movements_select_authorized ON public.stock_movements FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());`
- [L22](../../supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql#L22) — `REVOKE ALL ON TABLE public.stock_movements FROM PUBLIC, anon, authenticated;`
- [L23](../../supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql#L23) — `GRANT SELECT ON TABLE public.stock_movements TO authenticated;`
- [L26](../../supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql#L26) — `CREATE FUNCTION public.inventory_manager(p_organization_id uuid, p_store_id uuid)`
- [L38](../../supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql#L38) — `CREATE FUNCTION public.stock_amount(p_value numeric)`
- [L51](../../supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql#L51) — `CREATE FUNCTION public.stock_request_hash(p_key uuid, p_hash text, p_payload jsonb)`
- [L64](../../supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql#L64) — `CREATE FUNCTION public.add_stock_at_cost( p_organization_id uuid, p_store_id uuid, p_product_id uuid, p_quantity numeric, p_unit_cost numeric, p_selling_price numeric, p_source text, p_is_purchase boolean )`
- [L92](../../supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql#L92) — `REVOKE ALL ON FUNCTION public.inventory_manager(uuid,uuid) FROM PUBLIC, anon, authenticated;`
- [L93](../../supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql#L93) — `REVOKE ALL ON FUNCTION public.stock_amount(numeric) FROM PUBLIC, anon, authenticated;`
- [L94](../../supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql#L94) — `REVOKE ALL ON FUNCTION public.stock_request_hash(uuid,text,jsonb) FROM PUBLIC, anon, authenticated;`
- [L95](../../supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql#L95) — `REVOKE ALL ON FUNCTION public.add_stock_at_cost(uuid,uuid,uuid,numeric,numeric,numeric,text,boolean) FROM PUBLIC, anon, authenticated;`
- [L98](../../supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql#L98) — `CREATE TABLE IF NOT EXISTS public.inventory_batches`
- [L119](../../supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql#L119) — `ALTER TABLE public.inventory_batches ENABLE ROW LEVEL SECURITY;`
- [L120](../../supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql#L120) — `CREATE POLICY inventory_batches_branch_read ON public.inventory_batches FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());`
- [L122](../../supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql#L122) — `REVOKE ALL ON TABLE public.inventory_batches FROM PUBLIC, anon, authenticated;`
- [L123](../../supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql#L123) — `GRANT SELECT ON TABLE public.inventory_batches TO authenticated;`
- [L130](../../supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql#L130) — `CREATE FUNCTION public.post_stock_receipt( p_organization_id uuid, p_store_id uuid, p_supplier_name text, p_invoice_number text, p_invoice_date date, p_intake_method text, p_idempotency_key uuid, p_request_hash text, p_lines jsonb, p_supplier_id uuid, p_original_source_rows jsonb )`
- [L256](../../supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql#L256) — `REVOKE ALL ON FUNCTION public.post_stock_receipt(uuid,uuid,text,text,date,text,uuid,text,jsonb,uuid,jsonb) FROM PUBLIC, anon;`
- [L257](../../supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql#L257) — `GRANT EXECUTE ON FUNCTION public.post_stock_receipt(uuid,uuid,text,text,date,text,uuid,text,jsonb,uuid,jsonb) TO authenticated;`
- [L259](../../supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql#L259) — `CREATE OR REPLACE FUNCTION public.post_stock_receipt( p_organization_id uuid, p_store_id uuid, p_supplier_name text, p_invoice_number text, p_invoice_date date, p_intake_method text, p_idempotency_key uuid, p_request_hash text, p_lines jsonb )`

## [20261227000004_inventory_stock_and_purchasing.sql](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql)

- [L22](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L22) — `CREATE FUNCTION public.consume_stock_batches( p_organization_id uuid, p_store_id uuid, p_product_id uuid, p_quantity numeric, p_to_store_id uuid DEFAULT NULL )`
- [L60](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L60) — `REVOKE ALL ON FUNCTION public.consume_stock_batches(uuid,uuid,uuid,numeric,uuid) FROM PUBLIC, anon, authenticated;`
- [L63](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L63) — `CREATE TABLE IF NOT EXISTS public.inventory_adjustments`
- [L80](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L80) — `ALTER TABLE public.inventory_adjustments ENABLE ROW LEVEL SECURITY;`
- [L81](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L81) — `CREATE POLICY inventory_adjustments_branch_read ON public.inventory_adjustments FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());`
- [L83](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L83) — `REVOKE ALL ON TABLE public.inventory_adjustments FROM PUBLIC, anon, authenticated;`
- [L84](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L84) — `GRANT SELECT ON TABLE public.inventory_adjustments TO authenticated;`
- [L86](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L86) — `CREATE FUNCTION public.adjust_stock_quantity( p_organization_id uuid, p_store_id uuid, p_product_id uuid, p_quantity_delta numeric, p_adjustment_type text, p_reason text, p_idempotency_key uuid, p_request_hash text )`
- [L178](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L178) — `CREATE OR REPLACE FUNCTION public.post_stock_adjustment( p_organization_id uuid, p_store_id uuid, p_product_id uuid, p_quantity_delta numeric, p_reason text, p_source_type text, p_source_id uuid )`
- [L189](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L189) — `REVOKE ALL ON FUNCTION public.adjust_stock_quantity(uuid,uuid,uuid,numeric,text,text,uuid,text) FROM PUBLIC, anon;`
- [L190](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L190) — `GRANT EXECUTE ON FUNCTION public.adjust_stock_quantity(uuid,uuid,uuid,numeric,text,text,uuid,text) TO authenticated;`
- [L193](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L193) — `CREATE TABLE IF NOT EXISTS public.stock_transfers`
- [L210](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L210) — `CREATE TABLE IF NOT EXISTS public.stock_transfer_lines`
- [L221](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L221) — `ALTER TABLE public.stock_transfers ENABLE ROW LEVEL SECURITY;`
- [L222](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L222) — `ALTER TABLE public.stock_transfer_lines ENABLE ROW LEVEL SECURITY;`
- [L223](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L223) — `CREATE POLICY stock_transfers_read ON public.stock_transfers FOR SELECT TO authenticated USING ( public.has_store_access(organization_id, from_store_id) OR public.has_store_access(organization_id, to_store_id) OR public.is_platform_admin() );`
- [L231](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L231) — `CREATE POLICY stock_transfer_lines_read ON public.stock_transfer_lines FOR SELECT TO authenticated USING (EXISTS ( SELECT 1 FROM public.stock_transfers transfer WHERE transfer.organization_id = stock_transfer_lines.organization_id AND transfer.id = stock_transfer_lines.transfer_id ));`
- [L238](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L238) — `REVOKE ALL ON TABLE public.stock_transfers, public.stock_transfer_lines FROM PUBLIC, anon, authenticated;`
- [L239](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L239) — `GRANT SELECT ON TABLE public.stock_transfers, public.stock_transfer_lines TO authenticated;`
- [L241](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L241) — `CREATE FUNCTION public.post_stock_transfer( p_organization_id uuid, p_from_store_id uuid, p_to_store_id uuid, p_idempotency_key uuid, p_request_hash text, p_lines jsonb, p_notes text )`
- [L328](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L328) — `CREATE OR REPLACE FUNCTION public.post_stock_transfer( p_organization_id uuid, p_source_store_id uuid, p_dest_store_id uuid, p_product_id uuid, p_quantity numeric, p_reason text )`
- [L353](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L353) — `REVOKE ALL ON FUNCTION public.post_stock_transfer(uuid,uuid,uuid,uuid,text,jsonb,text) FROM PUBLIC, anon;`
- [L354](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L354) — `GRANT EXECUTE ON FUNCTION public.post_stock_transfer(uuid,uuid,uuid,uuid,text,jsonb,text) TO authenticated;`
- [L357](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L357) — `CREATE TABLE IF NOT EXISTS public.purchase_orders`
- [L378](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L378) — `CREATE TABLE IF NOT EXISTS public.purchase_order_lines`
- [L393](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L393) — `CREATE TABLE IF NOT EXISTS public.supplier_ledger_entries`
- [L414](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L414) — `CREATE OR REPLACE FUNCTION public.prevent_supplier_ledger_mutation()`
- [L424](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L424) — `CREATE TABLE IF NOT EXISTS public.purchase_returns`
- [L443](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L443) — `CREATE TABLE IF NOT EXISTS public.purchase_return_lines`
- [L458](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L458) — `ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;`
- [L459](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L459) — `ALTER TABLE public.purchase_order_lines ENABLE ROW LEVEL SECURITY;`
- [L460](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L460) — `ALTER TABLE public.supplier_ledger_entries ENABLE ROW LEVEL SECURITY;`
- [L461](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L461) — `ALTER TABLE public.purchase_returns ENABLE ROW LEVEL SECURITY;`
- [L462](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L462) — `ALTER TABLE public.purchase_return_lines ENABLE ROW LEVEL SECURITY;`
- [L464](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L464) — `CREATE POLICY purchase_orders_read ON public.purchase_orders FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());`
- [L466](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L466) — `CREATE POLICY purchase_order_lines_read ON public.purchase_order_lines FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());`
- [L468](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L468) — `CREATE POLICY supplier_ledger_read ON public.supplier_ledger_entries FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());`
- [L470](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L470) — `CREATE POLICY purchase_returns_read ON public.purchase_returns FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());`
- [L472](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L472) — `CREATE POLICY purchase_return_lines_read ON public.purchase_return_lines FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());`
- [L475](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L475) — `REVOKE ALL ON TABLE public.purchase_orders, public.purchase_order_lines, public.supplier_ledger_entries, public.purchase_returns, public.purchase_return_lines FROM PUBLIC, anon, authenticated;`
- [L479](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L479) — `GRANT SELECT ON TABLE public.purchase_orders, public.purchase_order_lines, public.supplier_ledger_entries, public.purchase_returns, public.purchase_return_lines TO authenticated;`
- [L484](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L484) — `CREATE OR REPLACE FUNCTION public.create_purchase_order( p_organization_id uuid, p_store_id uuid, p_supplier_id uuid, p_idempotency_key uuid, p_lines jsonb, p_notes text DEFAULT '' )`
- [L573](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L573) — `CREATE OR REPLACE FUNCTION public.receive_purchase_order( p_organization_id uuid, p_store_id uuid, p_purchase_order_id uuid, p_invoice_number text, p_invoice_date date, p_idempotency_key uuid, p_request_hash text )`
- [L654](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L654) — `CREATE OR REPLACE FUNCTION public.post_purchase_return( p_organization_id uuid, p_store_id uuid, p_supplier_id uuid, p_reason text, p_idempotency_key uuid, p_request_hash text, p_lines jsonb )`
- [L767](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L767) — `CREATE OR REPLACE FUNCTION public.record_supplier_payment( p_organization_id uuid, p_store_id uuid, p_supplier_id uuid, p_amount numeric, p_notes text, p_idempotency_key uuid )`
- [L813](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L813) — `CREATE OR REPLACE FUNCTION public.get_low_stock_alerts( p_organization_id uuid, p_store_id uuid )`
- [L845](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L845) — `CREATE OR REPLACE FUNCTION public.get_expiring_batches( p_organization_id uuid, p_store_id uuid, p_within_days integer DEFAULT 30 )`
- [L880](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L880) — `REVOKE ALL ON FUNCTION public.create_purchase_order(uuid,uuid,uuid,uuid,jsonb,text) FROM PUBLIC, anon;`
- [L881](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L881) — `REVOKE ALL ON FUNCTION public.receive_purchase_order(uuid,uuid,uuid,text,date,uuid,text) FROM PUBLIC, anon;`
- [L882](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L882) — `REVOKE ALL ON FUNCTION public.post_purchase_return(uuid,uuid,uuid,text,uuid,text,jsonb) FROM PUBLIC, anon;`
- [L883](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L883) — `REVOKE ALL ON FUNCTION public.record_supplier_payment(uuid,uuid,uuid,numeric,text,uuid) FROM PUBLIC, anon;`
- [L884](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L884) — `REVOKE ALL ON FUNCTION public.get_low_stock_alerts(uuid,uuid) FROM PUBLIC, anon;`
- [L885](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L885) — `REVOKE ALL ON FUNCTION public.get_expiring_batches(uuid,uuid,integer) FROM PUBLIC, anon;`
- [L887](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L887) — `GRANT EXECUTE ON FUNCTION public.create_purchase_order(uuid,uuid,uuid,uuid,jsonb,text) TO authenticated;`
- [L888](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L888) — `GRANT EXECUTE ON FUNCTION public.receive_purchase_order(uuid,uuid,uuid,text,date,uuid,text) TO authenticated;`
- [L889](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L889) — `GRANT EXECUTE ON FUNCTION public.post_purchase_return(uuid,uuid,uuid,text,uuid,text,jsonb) TO authenticated;`
- [L890](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L890) — `GRANT EXECUTE ON FUNCTION public.record_supplier_payment(uuid,uuid,uuid,numeric,text,uuid) TO authenticated;`
- [L891](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L891) — `GRANT EXECUTE ON FUNCTION public.get_low_stock_alerts(uuid,uuid) TO authenticated;`
- [L892](../../supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql#L892) — `GRANT EXECUTE ON FUNCTION public.get_expiring_batches(uuid,uuid,integer) TO authenticated;`

## [20261227000005_sales_payments_returns_and_crm.sql](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql)

- [L9](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L9) — `REVOKE INSERT ON public.sales FROM authenticated, anon, PUBLIC;`
- [L10](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L10) — `DROP POLICY IF EXISTS members_create_sales ON public.sales;`
- [L26](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L26) — `CREATE OR REPLACE FUNCTION public.next_invoice_number( p_organization_id uuid, p_store_id uuid, p_invoice_date date DEFAULT CURRENT_DATE )`
- [L92](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L92) — `CREATE TABLE public.sale_batch_allocations`
- [L102](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L102) — `ALTER TABLE public.sale_batch_allocations ENABLE ROW LEVEL SECURITY;`
- [L103](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L103) — `REVOKE ALL ON public.sale_batch_allocations FROM PUBLIC, anon, authenticated;`
- [L104](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L104) — `GRANT SELECT ON public.sale_batch_allocations TO authenticated;`
- [L105](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L105) — `CREATE POLICY sale_batches_read ON public.sale_batch_allocations FOR SELECT TO authenticated USING (public.has_store_access(organization_id,store_id));`
- [L109](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L109) — `CREATE TABLE IF NOT EXISTS public.sale_drafts`
- [L123](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L123) — `ALTER TABLE public.sale_drafts ENABLE ROW LEVEL SECURITY;`
- [L124](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L124) — `CREATE POLICY sale_drafts_branch_read ON public.sale_drafts FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());`
- [L126](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L126) — `CREATE POLICY sale_drafts_branch_write ON public.sale_drafts FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid() AND status = 'open' AND converted_sale_id IS NULL AND public.has_store_access(organization_id, store_id) AND public.has_workspace_entitlement(organization_id,'sales'));`
- [L129](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L129) — `CREATE POLICY sale_drafts_branch_update ON public.sale_drafts FOR UPDATE TO authenticated USING (created_by = auth.uid() AND status = 'open' AND public.has_store_access(organization_id, store_id)) WITH CHECK (created_by = auth.uid() AND status IN ('open','discarded') AND converted_sale_id IS NULL AND public.has_store_access(organization_id, store_id) AND public.has_workspace_entitlement(organization_id,'sales'));`
- [L133](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L133) — `REVOKE ALL ON TABLE public.sale_drafts FROM PUBLIC, anon, authenticated;`
- [L134](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L134) — `GRANT SELECT, INSERT, UPDATE ON TABLE public.sale_drafts TO authenticated;`
- [L141](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L141) — `CREATE OR REPLACE FUNCTION public.guard_customer_limits()`
- [L163](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L163) — `REVOKE ALL ON FUNCTION public.guard_customer_limits() FROM PUBLIC, anon, authenticated;`
- [L168](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L168) — `CREATE TABLE IF NOT EXISTS public.sale_returns`
- [L189](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L189) — `CREATE TABLE IF NOT EXISTS public.sale_return_lines`
- [L209](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L209) — `CREATE TABLE IF NOT EXISTS public.sale_refunds`
- [L237](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L237) — `CREATE OR REPLACE FUNCTION public.prevent_sale_refund_mutation()`
- [L247](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L247) — `ALTER TABLE public.sale_returns ENABLE ROW LEVEL SECURITY;`
- [L248](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L248) — `ALTER TABLE public.sale_return_lines ENABLE ROW LEVEL SECURITY;`
- [L249](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L249) — `ALTER TABLE public.sale_refunds ENABLE ROW LEVEL SECURITY;`
- [L251](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L251) — `CREATE POLICY sale_returns_read ON public.sale_returns FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());`
- [L253](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L253) — `CREATE POLICY sale_return_lines_read ON public.sale_return_lines FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());`
- [L255](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L255) — `CREATE POLICY sale_refunds_read ON public.sale_refunds FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());`
- [L258](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L258) — `REVOKE ALL ON TABLE public.sale_returns, public.sale_return_lines, public.sale_refunds FROM PUBLIC, anon, authenticated;`
- [L260](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L260) — `GRANT SELECT ON TABLE public.sale_returns, public.sale_return_lines, public.sale_refunds TO authenticated;`
- [L264](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L264) — `CREATE OR REPLACE FUNCTION public.post_sale_core( p_organization_id uuid, p_store_id uuid, p_customer_id uuid, p_idempotency_key uuid, p_request_hash text, p_lines jsonb, p_tenders jsonb, p_inter_state boolean, p_draft_id uuid, p_legacy_snapshot jsonb )`
- [L769](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L769) — `REVOKE ALL ON FUNCTION public.post_sale_core(uuid,uuid,uuid,uuid,text,jsonb,jsonb,boolean,uuid,jsonb) FROM PUBLIC, anon, authenticated;`
- [L772](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L772) — `CREATE OR REPLACE FUNCTION public.post_sale( p_organization_id uuid, p_store_id uuid, p_customer_id uuid, p_idempotency_key uuid, p_request_hash text, p_lines jsonb, p_tenders jsonb, p_inter_state boolean DEFAULT false, p_draft_id uuid DEFAULT NULL )`
- [L782](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L782) — `CREATE OR REPLACE FUNCTION public.post_sale( p_organization_id uuid, p_store_id uuid, p_customer_id uuid, p_customer_name_snapshot text, p_customer_phone_snapshot text, p_customer_address_snapshot text, p_customer_state_code_snapshot text, p_customer_gstin_snapshot text, p_idempotency_key uuid, p_request_hash text, p_payment_method text, p_lines jsonb )`
- [L797](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L797) — `CREATE OR REPLACE FUNCTION public.reconcile_sale_payment( p_organization_id uuid, p_store_id uuid, p_payment_id uuid, p_external_reference text )`
- [L848](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L848) — `CREATE OR REPLACE FUNCTION public.post_sale_return( p_organization_id uuid, p_store_id uuid, p_sale_id uuid, p_reason text, p_idempotency_key uuid, p_request_hash text, p_lines jsonb )`
- [L1061](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1061) — `CREATE OR REPLACE FUNCTION public.record_refund_allocation( p_organization_id uuid, p_store_id uuid, p_sale_id uuid, p_payment_id uuid, p_amount numeric, p_refund_method text, p_external_reference text, p_reason text, p_idempotency_key uuid, p_request_hash text, p_sale_return_id uuid, p_grouped boolean )`
- [L1209](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1209) — `CREATE TABLE public.sale_refund_requests`
- [L1221](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1221) — `ALTER TABLE public.sale_refund_requests ENABLE ROW LEVEL SECURITY;`
- [L1222](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1222) — `REVOKE ALL ON public.sale_refund_requests FROM PUBLIC, anon, authenticated;`
- [L1223](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1223) — `GRANT SELECT ON public.sale_refund_requests TO authenticated;`
- [L1224](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1224) — `CREATE POLICY refund_requests_read ON public.sale_refund_requests FOR SELECT TO authenticated USING (public.has_store_access(organization_id,store_id));`
- [L1229](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1229) — `REVOKE ALL ON FUNCTION public.record_refund_allocation(uuid,uuid,uuid,uuid,numeric,text,text,text,uuid,text,uuid,boolean) FROM PUBLIC, anon, authenticated;`
- [L1232](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1232) — `CREATE OR REPLACE FUNCTION public.record_sale_refund( p_organization_id uuid, p_store_id uuid, p_sale_id uuid, p_payment_id uuid, p_amount numeric, p_refund_method text, p_external_reference text, p_reason text, p_idempotency_key uuid, p_request_hash text, p_sale_return_id uuid DEFAULT NULL )`
- [L1242](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1242) — `CREATE OR REPLACE FUNCTION public.refund_sale_return( p_organization_id uuid, p_store_id uuid, p_sale_return_id uuid, p_idempotency_key uuid, p_reason text )`
- [L1308](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1308) — `REVOKE ALL ON FUNCTION public.refund_sale_return(uuid,uuid,uuid,uuid,text) FROM PUBLIC, anon;`
- [L1309](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1309) — `GRANT EXECUTE ON FUNCTION public.refund_sale_return(uuid,uuid,uuid,uuid,text) TO authenticated;`
- [L1312](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1312) — `CREATE OR REPLACE FUNCTION public.record_customer_payment( p_organization_id uuid, p_store_id uuid, p_customer_id uuid, p_amount numeric, p_notes text, p_idempotency_key uuid )`
- [L1338](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1338) — `CREATE OR REPLACE FUNCTION public.get_invoice_snapshot( p_organization_id uuid, p_store_id uuid, p_sale_id uuid )`
- [L1383](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1383) — `CREATE OR REPLACE FUNCTION public.get_customer_balance(p_organization_id uuid, p_customer_id uuid)`
- [L1396](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1396) — `CREATE OR REPLACE FUNCTION public.get_customer_statement(p_organization_id uuid, p_customer_id uuid)`
- [L1407](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1407) — `REVOKE ALL ON FUNCTION public.post_sale(uuid,uuid,uuid,uuid,text,jsonb,jsonb,boolean,uuid) FROM PUBLIC, anon;`
- [L1408](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1408) — `REVOKE ALL ON FUNCTION public.reconcile_sale_payment(uuid,uuid,uuid,text) FROM PUBLIC, anon;`
- [L1409](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1409) — `REVOKE ALL ON FUNCTION public.post_sale_return(uuid,uuid,uuid,text,uuid,text,jsonb) FROM PUBLIC, anon;`
- [L1410](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1410) — `REVOKE ALL ON FUNCTION public.record_sale_refund(uuid,uuid,uuid,uuid,numeric,text,text,text,uuid,text,uuid) FROM PUBLIC, anon;`
- [L1411](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1411) — `REVOKE ALL ON FUNCTION public.record_customer_payment(uuid,uuid,uuid,numeric,text,uuid) FROM PUBLIC, anon;`
- [L1412](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1412) — `REVOKE ALL ON FUNCTION public.get_invoice_snapshot(uuid,uuid,uuid) FROM PUBLIC, anon;`
- [L1413](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1413) — `REVOKE ALL ON FUNCTION public.get_customer_statement(uuid,uuid) FROM PUBLIC, anon;`
- [L1415](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1415) — `GRANT EXECUTE ON FUNCTION public.post_sale(uuid,uuid,uuid,uuid,text,jsonb,jsonb,boolean,uuid) TO authenticated;`
- [L1416](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1416) — `GRANT EXECUTE ON FUNCTION public.reconcile_sale_payment(uuid,uuid,uuid,text) TO authenticated;`
- [L1417](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1417) — `GRANT EXECUTE ON FUNCTION public.post_sale_return(uuid,uuid,uuid,text,uuid,text,jsonb) TO authenticated;`
- [L1418](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1418) — `GRANT EXECUTE ON FUNCTION public.record_sale_refund(uuid,uuid,uuid,uuid,numeric,text,text,text,uuid,text,uuid) TO authenticated;`
- [L1419](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1419) — `GRANT EXECUTE ON FUNCTION public.record_customer_payment(uuid,uuid,uuid,numeric,text,uuid) TO authenticated;`
- [L1420](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1420) — `GRANT EXECUTE ON FUNCTION public.get_invoice_snapshot(uuid,uuid,uuid) TO authenticated;`
- [L1421](../../supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql#L1421) — `GRANT EXECUTE ON FUNCTION public.get_customer_statement(uuid,uuid) TO authenticated;`

## [20261227000006_finance_scheduling_outbox_files_integrations_reports.sql](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql)

- [L10](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L10) — `CREATE TABLE IF NOT EXISTS public.expenses`
- [L30](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L30) — `CREATE TABLE IF NOT EXISTS public.cash_sessions`
- [L49](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L49) — `ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;`
- [L50](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L50) — `ALTER TABLE public.cash_sessions ENABLE ROW LEVEL SECURITY;`
- [L51](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L51) — `CREATE POLICY expenses_read ON public.expenses FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());`
- [L53](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L53) — `CREATE POLICY cash_sessions_read ON public.cash_sessions FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());`
- [L55](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L55) — `REVOKE ALL ON TABLE public.expenses, public.cash_sessions FROM PUBLIC, anon, authenticated;`
- [L56](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L56) — `GRANT SELECT ON TABLE public.expenses, public.cash_sessions TO authenticated;`
- [L58](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L58) — `CREATE OR REPLACE FUNCTION public.record_expense( p_organization_id uuid, p_store_id uuid, p_category text, p_amount numeric, p_payment_method text, p_expense_date date, p_description text, p_idempotency_key uuid )`
- [L115](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L115) — `CREATE OR REPLACE FUNCTION public.void_expense( p_organization_id uuid, p_store_id uuid, p_expense_id uuid, p_reason text )`
- [L162](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L162) — `CREATE OR REPLACE FUNCTION public.open_cash_session( p_organization_id uuid, p_store_id uuid, p_opening_cash numeric, p_notes text DEFAULT '' )`
- [L199](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L199) — `CREATE OR REPLACE FUNCTION public.close_cash_session( p_organization_id uuid, p_store_id uuid, p_session_id uuid, p_actual_closing_cash numeric, p_notes text DEFAULT '' )`
- [L289](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L289) — `CREATE TABLE IF NOT EXISTS public.service_resources`
- [L301](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L301) — `CREATE TABLE IF NOT EXISTS public.appointments`
- [L327](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L327) — `ALTER TABLE public.service_resources ENABLE ROW LEVEL SECURITY;`
- [L328](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L328) — `ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;`
- [L329](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L329) — `CREATE POLICY service_resources_read ON public.service_resources FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());`
- [L331](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L331) — `CREATE POLICY service_resources_manage ON public.service_resources FOR ALL TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner', 'admin'])) WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));`
- [L334](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L334) — `CREATE POLICY appointments_read ON public.appointments FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id) OR public.is_platform_admin());`
- [L336](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L336) — `REVOKE ALL ON TABLE public.service_resources, public.appointments FROM PUBLIC, anon, authenticated;`
- [L337](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L337) — `GRANT SELECT, INSERT, UPDATE ON TABLE public.service_resources TO authenticated;`
- [L338](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L338) — `GRANT SELECT ON TABLE public.appointments TO authenticated;`
- [L340](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L340) — `CREATE OR REPLACE FUNCTION public.book_appointment( p_organization_id uuid, p_store_id uuid, p_resource_id uuid, p_starts_at timestamptz, p_ends_at timestamptz, p_customer_id uuid DEFAULT NULL, p_service_product_id uuid DEFAULT NULL, p_status text DEFAULT 'booked', p_timezone text DEFAULT 'Asia/Kolkata', p_notes text DEFAULT '' )`
- [L406](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L406) — `CREATE OR REPLACE FUNCTION public.reschedule_appointment( p_organization_id uuid, p_store_id uuid, p_appointment_id uuid, p_new_starts_at timestamptz, p_new_ends_at timestamptz )`
- [L465](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L465) — `CREATE OR REPLACE FUNCTION public.cancel_appointment( p_organization_id uuid, p_store_id uuid, p_appointment_id uuid, p_reason text DEFAULT 'Cancelled' )`
- [L507](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L507) — `CREATE OR REPLACE FUNCTION public.guard_file_registration()`
- [L518](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L518) — `REVOKE ALL ON FUNCTION public.guard_file_registration() FROM PUBLIC, anon, authenticated;`
- [L524](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L524) — `CREATE TABLE IF NOT EXISTS public.integration_adapters`
- [L536](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L536) — `CREATE TABLE IF NOT EXISTS public.integration_events`
- [L552](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L552) — `ALTER TABLE public.integration_adapters ENABLE ROW LEVEL SECURITY;`
- [L553](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L553) — `ALTER TABLE public.integration_events ENABLE ROW LEVEL SECURITY;`
- [L554](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L554) — `CREATE POLICY integration_adapters_read ON public.integration_adapters FOR SELECT TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']) OR public.is_platform_admin());`
- [L556](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L556) — `CREATE POLICY integration_events_read ON public.integration_events FOR SELECT TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner', 'admin']) OR public.is_platform_admin());`
- [L558](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L558) — `REVOKE ALL ON TABLE public.integration_adapters, public.integration_events FROM PUBLIC, anon, authenticated;`
- [L559](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L559) — `GRANT SELECT ON TABLE public.integration_adapters, public.integration_events TO authenticated;`
- [L561](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L561) — `CREATE OR REPLACE FUNCTION public.record_integration_event( p_organization_id uuid, p_adapter_key text, p_direction text, p_event_type text, p_dedupe_key text, p_payload jsonb )`
- [L619](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L619) — `CREATE OR REPLACE FUNCTION public.get_finance_reconciliation( p_organization_id uuid, p_store_id uuid DEFAULT NULL )`
- [L715](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L715) — `CREATE OR REPLACE FUNCTION public.get_collections_report( p_organization_id uuid, p_store_id uuid DEFAULT NULL )`
- [L763](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L763) — `REVOKE ALL ON FUNCTION public.record_expense(uuid,uuid,text,numeric,text,date,text,uuid) FROM PUBLIC, anon;`
- [L764](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L764) — `REVOKE ALL ON FUNCTION public.void_expense(uuid,uuid,uuid,text) FROM PUBLIC, anon;`
- [L765](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L765) — `REVOKE ALL ON FUNCTION public.open_cash_session(uuid,uuid,numeric,text) FROM PUBLIC, anon;`
- [L766](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L766) — `REVOKE ALL ON FUNCTION public.close_cash_session(uuid,uuid,uuid,numeric,text) FROM PUBLIC, anon;`
- [L767](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L767) — `REVOKE ALL ON FUNCTION public.book_appointment(uuid,uuid,uuid,timestamptz,timestamptz,uuid,uuid,text,text,text) FROM PUBLIC, anon;`
- [L768](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L768) — `REVOKE ALL ON FUNCTION public.reschedule_appointment(uuid,uuid,uuid,timestamptz,timestamptz) FROM PUBLIC, anon;`
- [L769](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L769) — `REVOKE ALL ON FUNCTION public.cancel_appointment(uuid,uuid,uuid,text) FROM PUBLIC, anon;`
- [L770](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L770) — `REVOKE ALL ON FUNCTION public.record_integration_event(uuid,text,text,text,text,jsonb) FROM PUBLIC, anon;`
- [L771](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L771) — `REVOKE ALL ON FUNCTION public.get_finance_reconciliation(uuid,uuid) FROM PUBLIC, anon;`
- [L772](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L772) — `REVOKE ALL ON FUNCTION public.get_collections_report(uuid,uuid) FROM PUBLIC, anon;`
- [L774](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L774) — `GRANT EXECUTE ON FUNCTION public.record_expense(uuid,uuid,text,numeric,text,date,text,uuid) TO authenticated;`
- [L775](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L775) — `GRANT EXECUTE ON FUNCTION public.void_expense(uuid,uuid,uuid,text) TO authenticated;`
- [L776](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L776) — `GRANT EXECUTE ON FUNCTION public.open_cash_session(uuid,uuid,numeric,text) TO authenticated;`
- [L777](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L777) — `GRANT EXECUTE ON FUNCTION public.close_cash_session(uuid,uuid,uuid,numeric,text) TO authenticated;`
- [L778](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L778) — `GRANT EXECUTE ON FUNCTION public.book_appointment(uuid,uuid,uuid,timestamptz,timestamptz,uuid,uuid,text,text,text) TO authenticated;`
- [L779](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L779) — `GRANT EXECUTE ON FUNCTION public.reschedule_appointment(uuid,uuid,uuid,timestamptz,timestamptz) TO authenticated;`
- [L780](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L780) — `GRANT EXECUTE ON FUNCTION public.cancel_appointment(uuid,uuid,uuid,text) TO authenticated;`
- [L781](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L781) — `GRANT EXECUTE ON FUNCTION public.record_integration_event(uuid,text,text,text,text,jsonb) TO authenticated;`
- [L782](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L782) — `GRANT EXECUTE ON FUNCTION public.get_finance_reconciliation(uuid,uuid) TO authenticated;`
- [L783](../../supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql#L783) — `GRANT EXECUTE ON FUNCTION public.get_collections_report(uuid,uuid) TO authenticated;`

## [20261228000001_platform_admin.sql](../../supabase/migrations/20261228000001_platform_admin.sql)

- [L2](../../supabase/migrations/20261228000001_platform_admin.sql#L2) — `CREATE TABLE public.platform_workspace_controls`
- [L9](../../supabase/migrations/20261228000001_platform_admin.sql#L9) — `CREATE TABLE public.platform_action_audit`
- [L21](../../supabase/migrations/20261228000001_platform_admin.sql#L21) — `ALTER TABLE public.platform_workspace_controls ENABLE ROW LEVEL SECURITY;`
- [L22](../../supabase/migrations/20261228000001_platform_admin.sql#L22) — `ALTER TABLE public.platform_action_audit ENABLE ROW LEVEL SECURITY;`
- [L23](../../supabase/migrations/20261228000001_platform_admin.sql#L23) — `REVOKE ALL ON public.platform_workspace_controls, public.platform_action_audit FROM PUBLIC, anon, authenticated;`
- [L24](../../supabase/migrations/20261228000001_platform_admin.sql#L24) — `REVOKE UPDATE ON public.organization_subscriptions FROM PUBLIC, anon, authenticated;`
- [L116](../../supabase/migrations/20261228000001_platform_admin.sql#L116) — `CREATE FUNCTION public.workspace_enabled(p_id uuid)`
- [L120](../../supabase/migrations/20261228000001_platform_admin.sql#L120) — `REVOKE ALL ON FUNCTION public.workspace_enabled(uuid) FROM PUBLIC, anon, authenticated;`
- [L122](../../supabase/migrations/20261228000001_platform_admin.sql#L122) — `CREATE OR REPLACE FUNCTION public.is_active_member(org_id uuid)`
- [L136](../../supabase/migrations/20261228000001_platform_admin.sql#L136) — `CREATE OR REPLACE FUNCTION public.has_org_role(org_id uuid, allowed_roles text[])`
- [L151](../../supabase/migrations/20261228000001_platform_admin.sql#L151) — `CREATE OR REPLACE FUNCTION public.has_store_access(org_id uuid, str_id uuid)`
- [L175](../../supabase/migrations/20261228000001_platform_admin.sql#L175) — `CREATE OR REPLACE FUNCTION public.archive_file_object( p_organization_id uuid, p_file_id uuid, p_reason text DEFAULT NULL )`
- [L252](../../supabase/migrations/20261228000001_platform_admin.sql#L252) — `CREATE FUNCTION public.subscription_effective_status(s public.organization_subscriptions)`
- [L262](../../supabase/migrations/20261228000001_platform_admin.sql#L262) — `CREATE FUNCTION public.platform_plan_features(p_features jsonb)`
- [L270](../../supabase/migrations/20261228000001_platform_admin.sql#L270) — `REVOKE ALL ON FUNCTION public.subscription_effective_status(public.organization_subscriptions), public.platform_plan_features(jsonb) FROM PUBLIC, anon, authenticated;`
- [L273](../../supabase/migrations/20261228000001_platform_admin.sql#L273) — `CREATE OR REPLACE FUNCTION public.get_organization_access_state(p_organization_id uuid)`
- [L301](../../supabase/migrations/20261228000001_platform_admin.sql#L301) — `CREATE OR REPLACE FUNCTION public.has_workspace_entitlement(p_organization_id uuid, p_feature_key text)`
- [L316](../../supabase/migrations/20261228000001_platform_admin.sql#L316) — `CREATE FUNCTION public.guard_inventory_module()`
- [L329](../../supabase/migrations/20261228000001_platform_admin.sql#L329) — `REVOKE ALL ON FUNCTION public.guard_inventory_module() FROM PUBLIC, anon, authenticated;`
- [L344](../../supabase/migrations/20261228000001_platform_admin.sql#L344) — `CREATE FUNCTION public.platform_controllable_features(p_features jsonb)`
- [L351](../../supabase/migrations/20261228000001_platform_admin.sql#L351) — `REVOKE ALL ON FUNCTION public.platform_controllable_features(jsonb) FROM PUBLIC, anon, authenticated;`
- [L353](../../supabase/migrations/20261228000001_platform_admin.sql#L353) — `CREATE FUNCTION public.platform_overview(p_search text, p_offset integer)`
- [L390](../../supabase/migrations/20261228000001_platform_admin.sql#L390) — `CREATE FUNCTION public.platform_action( p_organization_id uuid, p_action text, p_reason text, p_feature text DEFAULT NULL )`
- [L443](../../supabase/migrations/20261228000001_platform_admin.sql#L443) — `REVOKE ALL ON FUNCTION public.platform_overview(text,integer), public.platform_action(uuid,text,text,text) FROM PUBLIC, anon, authenticated;`
- [L445](../../supabase/migrations/20261228000001_platform_admin.sql#L445) — `GRANT EXECUTE ON FUNCTION public.platform_overview(text,integer), public.platform_action(uuid,text,text,text) TO authenticated;`

## [20261229000001_workspace_dashboard.sql](../../supabase/migrations/20261229000001_workspace_dashboard.sql)

- [L2](../../supabase/migrations/20261229000001_workspace_dashboard.sql#L2) — `CREATE TABLE public.workspace_configuration`
- [L12](../../supabase/migrations/20261229000001_workspace_dashboard.sql#L12) — `ALTER TABLE public.workspace_configuration ENABLE ROW LEVEL SECURITY;`
- [L13](../../supabase/migrations/20261229000001_workspace_dashboard.sql#L13) — `REVOKE ALL ON public.workspace_configuration FROM PUBLIC,anon,authenticated;`
- [L15](../../supabase/migrations/20261229000001_workspace_dashboard.sql#L15) — `CREATE FUNCTION public.provision_workspace(p_input jsonb)`
- [L64](../../supabase/migrations/20261229000001_workspace_dashboard.sql#L64) — `CREATE FUNCTION public.workspace_modules(org uuid)`
- [L82](../../supabase/migrations/20261229000001_workspace_dashboard.sql#L82) — `REVOKE ALL ON FUNCTION public.workspace_modules(uuid) FROM PUBLIC,anon,authenticated;`
- [L84](../../supabase/migrations/20261229000001_workspace_dashboard.sql#L84) — `CREATE FUNCTION public.list_workspaces()`
- [L102](../../supabase/migrations/20261229000001_workspace_dashboard.sql#L102) — `CREATE FUNCTION public.workspace_dashboard(p_organization_id uuid,p_store_id uuid,p_days integer,p_query text)`
- [L183](../../supabase/migrations/20261229000001_workspace_dashboard.sql#L183) — `REVOKE ALL ON FUNCTION public.provision_workspace(jsonb),public.list_workspaces(), public.workspace_dashboard(uuid,uuid,integer,text) FROM PUBLIC,anon;`
- [L185](../../supabase/migrations/20261229000001_workspace_dashboard.sql#L185) — `GRANT EXECUTE ON FUNCTION public.provision_workspace(jsonb),public.list_workspaces(), public.workspace_dashboard(uuid,uuid,integer,text) TO authenticated;`

## [20261229000002_mobile_devices.sql](../../supabase/migrations/20261229000002_mobile_devices.sql)

- [L1](../../supabase/migrations/20261229000002_mobile_devices.sql#L1) — `CREATE TABLE public.mobile_products`
- [L11](../../supabase/migrations/20261229000002_mobile_devices.sql#L11) — `CREATE TABLE public.mobile_warranties`
- [L25](../../supabase/migrations/20261229000002_mobile_devices.sql#L25) — `CREATE TABLE public.mobile_requests`
- [L35](../../supabase/migrations/20261229000002_mobile_devices.sql#L35) — `ALTER TABLE public.mobile_products ENABLE ROW LEVEL SECURITY;`
- [L36](../../supabase/migrations/20261229000002_mobile_devices.sql#L36) — `ALTER TABLE public.mobile_warranties ENABLE ROW LEVEL SECURITY;`
- [L37](../../supabase/migrations/20261229000002_mobile_devices.sql#L37) — `ALTER TABLE public.mobile_requests ENABLE ROW LEVEL SECURITY;`
- [L38](../../supabase/migrations/20261229000002_mobile_devices.sql#L38) — `REVOKE ALL ON public.mobile_products,public.mobile_warranties,public.mobile_requests FROM PUBLIC,anon,authenticated;`
- [L40](../../supabase/migrations/20261229000002_mobile_devices.sql#L40) — `CREATE FUNCTION public.require_mobile_access(p_organization_id uuid,p_store_id uuid,p_roles text[])`
- [L51](../../supabase/migrations/20261229000002_mobile_devices.sql#L51) — `REVOKE ALL ON FUNCTION public.require_mobile_access(uuid,uuid,text[]) FROM PUBLIC,anon,authenticated;`
- [L53](../../supabase/migrations/20261229000002_mobile_devices.sql#L53) — `CREATE FUNCTION public.guard_mobile_tracking()`
- [L65](../../supabase/migrations/20261229000002_mobile_devices.sql#L65) — `CREATE FUNCTION public.check_mobile_unit()`
- [L89](../../supabase/migrations/20261229000002_mobile_devices.sql#L89) — `CREATE FUNCTION public.check_mobile_stock()`
- [L109](../../supabase/migrations/20261229000002_mobile_devices.sql#L109) — `CREATE FUNCTION public.snapshot_mobile_warranty()`
- [L127](../../supabase/migrations/20261229000002_mobile_devices.sql#L127) — `CREATE FUNCTION public.mobile_return_disposition()`
- [L146](../../supabase/migrations/20261229000002_mobile_devices.sql#L146) — `REVOKE ALL ON FUNCTION public.guard_mobile_tracking(),public.check_mobile_unit(),public.check_mobile_stock(), public.snapshot_mobile_warranty(),public.mobile_return_disposition() FROM PUBLIC,anon,authenticated;`
- [L149](../../supabase/migrations/20261229000002_mobile_devices.sql#L149) — `CREATE FUNCTION public.mobile_receive(org uuid,branch uuid,command jsonb)`
- [L203](../../supabase/migrations/20261229000002_mobile_devices.sql#L203) — `REVOKE ALL ON FUNCTION public.mobile_receive(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated;`
- [L205](../../supabase/migrations/20261229000002_mobile_devices.sql#L205) — `CREATE FUNCTION public.mobile_checkout(org uuid,branch uuid,command jsonb,manager boolean)`
- [L251](../../supabase/migrations/20261229000002_mobile_devices.sql#L251) — `REVOKE ALL ON FUNCTION public.mobile_checkout(uuid,uuid,jsonb,boolean) FROM PUBLIC,anon,authenticated;`
- [L253](../../supabase/migrations/20261229000002_mobile_devices.sql#L253) — `CREATE FUNCTION public.post_mobile_command(p_organization_id uuid,p_store_id uuid,p_idempotency_key uuid,p_command jsonb)`
- [L353](../../supabase/migrations/20261229000002_mobile_devices.sql#L353) — `REVOKE ALL ON FUNCTION public.post_mobile_command(uuid,uuid,uuid,jsonb) FROM PUBLIC,anon;`
- [L354](../../supabase/migrations/20261229000002_mobile_devices.sql#L354) — `GRANT EXECUTE ON FUNCTION public.post_mobile_command(uuid,uuid,uuid,jsonb) TO authenticated;`

## [20261229000003_mobile_repairs.sql](../../supabase/migrations/20261229000003_mobile_repairs.sql)

- [L1](../../supabase/migrations/20261229000003_mobile_repairs.sql#L1) — `CREATE TABLE public.mobile_repair_jobs`
- [L30](../../supabase/migrations/20261229000003_mobile_repairs.sql#L30) — `CREATE TABLE public.mobile_repair_events`
- [L55](../../supabase/migrations/20261229000003_mobile_repairs.sql#L55) — `ALTER TABLE public.mobile_repair_jobs ENABLE ROW LEVEL SECURITY;`
- [L56](../../supabase/migrations/20261229000003_mobile_repairs.sql#L56) — `ALTER TABLE public.mobile_repair_events ENABLE ROW LEVEL SECURITY;`
- [L57](../../supabase/migrations/20261229000003_mobile_repairs.sql#L57) — `REVOKE ALL ON public.mobile_repair_jobs, public.mobile_repair_events FROM PUBLIC, anon, authenticated;`
- [L61](../../supabase/migrations/20261229000003_mobile_repairs.sql#L61) — `CREATE FUNCTION public.guard_mobile_repair_return()`
- [L75](../../supabase/migrations/20261229000003_mobile_repairs.sql#L75) — `REVOKE ALL ON FUNCTION public.guard_mobile_repair_return() FROM PUBLIC, anon, authenticated;`
- [L79](../../supabase/migrations/20261229000003_mobile_repairs.sql#L79) — `CREATE FUNCTION public.mobile_repair_technicians(p_organization_id uuid, p_store_id uuid)`
- [L95](../../supabase/migrations/20261229000003_mobile_repairs.sql#L95) — `REVOKE ALL ON FUNCTION public.mobile_repair_technicians(uuid,uuid) FROM PUBLIC, anon, authenticated;`
- [L97](../../supabase/migrations/20261229000003_mobile_repairs.sql#L97) — `CREATE FUNCTION public.post_mobile_repair( p_organization_id uuid, p_store_id uuid, p_idempotency_key uuid, p_command jsonb )`
- [L249](../../supabase/migrations/20261229000003_mobile_repairs.sql#L249) — `REVOKE ALL ON FUNCTION public.post_mobile_repair(uuid,uuid,uuid,jsonb) FROM PUBLIC,anon;`
- [L250](../../supabase/migrations/20261229000003_mobile_repairs.sql#L250) — `GRANT EXECUTE ON FUNCTION public.post_mobile_repair(uuid,uuid,uuid,jsonb) TO authenticated;`
- [L252](../../supabase/migrations/20261229000003_mobile_repairs.sql#L252) — `CREATE FUNCTION public.get_mobile_repairs( p_organization_id uuid, p_store_id uuid, p_search text DEFAULT '', p_offset integer DEFAULT 0 )`
- [L310](../../supabase/migrations/20261229000003_mobile_repairs.sql#L310) — `REVOKE ALL ON FUNCTION public.get_mobile_repairs(uuid,uuid,text,integer) FROM PUBLIC,anon;`
- [L311](../../supabase/migrations/20261229000003_mobile_repairs.sql#L311) — `GRANT EXECUTE ON FUNCTION public.get_mobile_repairs(uuid,uuid,text,integer) TO authenticated;`

## [20261229000004_restaurant_menu_schema.sql](../../supabase/migrations/20261229000004_restaurant_menu_schema.sql)

- [L11](../../supabase/migrations/20261229000004_restaurant_menu_schema.sql#L11) — `CREATE TABLE IF NOT EXISTS public.menu_categories`
- [L51](../../supabase/migrations/20261229000004_restaurant_menu_schema.sql#L51) — `CREATE TABLE IF NOT EXISTS public.modifier_groups`
- [L69](../../supabase/migrations/20261229000004_restaurant_menu_schema.sql#L69) — `CREATE TABLE IF NOT EXISTS public.recipe_units`
- [L89](../../supabase/migrations/20261229000004_restaurant_menu_schema.sql#L89) — `ALTER TABLE public.menu_categories ENABLE ROW LEVEL SECURITY;`
- [L90](../../supabase/migrations/20261229000004_restaurant_menu_schema.sql#L90) — `ALTER TABLE public.modifier_groups ENABLE ROW LEVEL SECURITY;`
- [L91](../../supabase/migrations/20261229000004_restaurant_menu_schema.sql#L91) — `ALTER TABLE public.recipe_units ENABLE ROW LEVEL SECURITY;`
- [L93](../../supabase/migrations/20261229000004_restaurant_menu_schema.sql#L93) — `CREATE POLICY "members_read_menu_categories" ON public.menu_categories FOR SELECT TO authenticated USING (public.is_active_member(organization_id));`
- [L96](../../supabase/migrations/20261229000004_restaurant_menu_schema.sql#L96) — `CREATE POLICY "admins_manage_menu_categories" ON public.menu_categories FOR ALL TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner', 'admin'])) WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));`
- [L101](../../supabase/migrations/20261229000004_restaurant_menu_schema.sql#L101) — `CREATE POLICY "members_read_modifier_groups" ON public.modifier_groups FOR SELECT TO authenticated USING (public.is_active_member(organization_id));`
- [L104](../../supabase/migrations/20261229000004_restaurant_menu_schema.sql#L104) — `CREATE POLICY "admins_manage_modifier_groups" ON public.modifier_groups FOR ALL TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner', 'admin'])) WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));`
- [L109](../../supabase/migrations/20261229000004_restaurant_menu_schema.sql#L109) — `CREATE POLICY "members_read_recipe_units" ON public.recipe_units FOR SELECT TO authenticated USING (public.is_active_member(organization_id));`
- [L112](../../supabase/migrations/20261229000004_restaurant_menu_schema.sql#L112) — `CREATE POLICY "admins_manage_recipe_units" ON public.recipe_units FOR ALL TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner', 'admin'])) WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));`
- [L118](../../supabase/migrations/20261229000004_restaurant_menu_schema.sql#L118) — `GRANT SELECT ON public.menu_categories, public.modifier_groups, public.recipe_units TO authenticated;`
- [L119](../../supabase/migrations/20261229000004_restaurant_menu_schema.sql#L119) — `GRANT INSERT, UPDATE, DELETE ON public.menu_categories, public.modifier_groups, public.recipe_units TO authenticated;`

## [20261229000005_clinic_patients_doctors.sql](../../supabase/migrations/20261229000005_clinic_patients_doctors.sql)

- [L16](../../supabase/migrations/20261229000005_clinic_patients_doctors.sql#L16) — `CREATE TABLE IF NOT EXISTS public.clinic_patients`
- [L41](../../supabase/migrations/20261229000005_clinic_patients_doctors.sql#L41) — `CREATE TABLE IF NOT EXISTS public.clinic_patient_consent`
- [L59](../../supabase/migrations/20261229000005_clinic_patients_doctors.sql#L59) — `CREATE TABLE IF NOT EXISTS public.clinic_doctors`
- [L81](../../supabase/migrations/20261229000005_clinic_patients_doctors.sql#L81) — `CREATE TABLE IF NOT EXISTS public.clinic_staff`
- [L97](../../supabase/migrations/20261229000005_clinic_patients_doctors.sql#L97) — `ALTER TABLE public.clinic_patients ENABLE ROW LEVEL SECURITY;`
- [L98](../../supabase/migrations/20261229000005_clinic_patients_doctors.sql#L98) — `ALTER TABLE public.clinic_patient_consent ENABLE ROW LEVEL SECURITY;`
- [L99](../../supabase/migrations/20261229000005_clinic_patients_doctors.sql#L99) — `ALTER TABLE public.clinic_doctors ENABLE ROW LEVEL SECURITY;`
- [L100](../../supabase/migrations/20261229000005_clinic_patients_doctors.sql#L100) — `ALTER TABLE public.clinic_staff ENABLE ROW LEVEL SECURITY;`
- [L103](../../supabase/migrations/20261229000005_clinic_patients_doctors.sql#L103) — `CREATE POLICY "clinic_members_read_patients" ON public.clinic_patients FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));`
- [L106](../../supabase/migrations/20261229000005_clinic_patients_doctors.sql#L106) — `CREATE POLICY "clinic_manage_patients" ON public.clinic_patients FOR ALL TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner','admin','doctor','receptionist']) AND public.has_store_access(organization_id, store_id)) WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin','doctor','receptionist']) AND public.has_store_access(organization_id, store_id));`
- [L114](../../supabase/migrations/20261229000005_clinic_patients_doctors.sql#L114) — `CREATE POLICY "clinic_members_read_consent" ON public.clinic_patient_consent FOR SELECT TO authenticated USING (public.has_store_access(organization_id, (SELECT store_id FROM public.clinic_patients WHERE id = patient_id)));`
- [L117](../../supabase/migrations/20261229000005_clinic_patients_doctors.sql#L117) — `CREATE POLICY "clinic_manage_consent" ON public.clinic_patient_consent FOR ALL TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner','admin','doctor','receptionist']) AND public.has_store_access(organization_id, (SELECT store_id FROM public.clinic_patients WHERE id = patient_id))) WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin','doctor','receptionist']) AND public.has_store_access(organization_id, (SELECT store_id FROM public.clinic_patients WHERE id = patient_id)));`
- [L125](../../supabase/migrations/20261229000005_clinic_patients_doctors.sql#L125) — `CREATE POLICY "clinic_members_read_doctors" ON public.clinic_doctors FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));`
- [L128](../../supabase/migrations/20261229000005_clinic_patients_doctors.sql#L128) — `CREATE POLICY "clinic_manage_doctors" ON public.clinic_doctors FOR ALL TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner','admin']) AND public.has_store_access(organization_id, store_id)) WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin']) AND public.has_store_access(organization_id, store_id));`
- [L136](../../supabase/migrations/20261229000005_clinic_patients_doctors.sql#L136) — `CREATE POLICY "clinic_members_read_staff" ON public.clinic_staff FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));`
- [L139](../../supabase/migrations/20261229000005_clinic_patients_doctors.sql#L139) — `CREATE POLICY "clinic_manage_staff" ON public.clinic_staff FOR ALL TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner','admin']) AND public.has_store_access(organization_id, store_id)) WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin']) AND public.has_store_access(organization_id, store_id));`
- [L147](../../supabase/migrations/20261229000005_clinic_patients_doctors.sql#L147) — `GRANT SELECT ON public.clinic_patients, public.clinic_patient_consent, public.clinic_doctors, public.clinic_staff TO authenticated;`
- [L148](../../supabase/migrations/20261229000005_clinic_patients_doctors.sql#L148) — `GRANT INSERT, UPDATE, DELETE ON public.clinic_patients, public.clinic_patient_consent, public.clinic_doctors, public.clinic_staff TO authenticated;`

## [20261229000006_clinic_visits_prescriptions.sql](../../supabase/migrations/20261229000006_clinic_visits_prescriptions.sql)

- [L11](../../supabase/migrations/20261229000006_clinic_visits_prescriptions.sql#L11) — `CREATE TABLE IF NOT EXISTS public.clinic_visits`
- [L39](../../supabase/migrations/20261229000006_clinic_visits_prescriptions.sql#L39) — `CREATE TABLE IF NOT EXISTS public.clinic_prescriptions`
- [L63](../../supabase/migrations/20261229000006_clinic_visits_prescriptions.sql#L63) — `ALTER TABLE public.clinic_visits ENABLE ROW LEVEL SECURITY;`
- [L64](../../supabase/migrations/20261229000006_clinic_visits_prescriptions.sql#L64) — `ALTER TABLE public.clinic_prescriptions ENABLE ROW LEVEL SECURITY;`
- [L67](../../supabase/migrations/20261229000006_clinic_visits_prescriptions.sql#L67) — `CREATE POLICY "clinic_members_read_visits" ON public.clinic_visits FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));`
- [L70](../../supabase/migrations/20261229000006_clinic_visits_prescriptions.sql#L70) — `CREATE POLICY "clinic_manage_visits" ON public.clinic_visits FOR ALL TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner','admin','doctor','receptionist']) AND public.has_store_access(organization_id, store_id)) WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin','doctor','receptionist']) AND public.has_store_access(organization_id, store_id));`
- [L78](../../supabase/migrations/20261229000006_clinic_visits_prescriptions.sql#L78) — `CREATE POLICY "clinic_members_read_prescriptions" ON public.clinic_prescriptions FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));`
- [L81](../../supabase/migrations/20261229000006_clinic_visits_prescriptions.sql#L81) — `CREATE POLICY "clinic_manage_prescriptions" ON public.clinic_prescriptions FOR ALL TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner','admin','doctor']) AND public.has_store_access(organization_id, store_id)) WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin','doctor']) AND public.has_store_access(organization_id, store_id));`
- [L89](../../supabase/migrations/20261229000006_clinic_visits_prescriptions.sql#L89) — `GRANT SELECT ON public.clinic_visits, public.clinic_prescriptions TO authenticated;`
- [L90](../../supabase/migrations/20261229000006_clinic_visits_prescriptions.sql#L90) — `GRANT INSERT, UPDATE, DELETE ON public.clinic_visits, public.clinic_prescriptions TO authenticated;`

## [20261230000001_pharmacy_medicines_prescriptions.sql](../../supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql)

- [L21](../../supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql#L21) — `CREATE TABLE IF NOT EXISTS public.pharmacy_medicines`
- [L45](../../supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql#L45) — `CREATE TABLE IF NOT EXISTS public.pharmacy_prescriptions`
- [L69](../../supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql#L69) — `CREATE TABLE IF NOT EXISTS public.pharmacy_dispensing_events`
- [L91](../../supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql#L91) — `CREATE TABLE IF NOT EXISTS public.pharmacy_stock_batches`
- [L114](../../supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql#L114) — `ALTER TABLE public.pharmacy_medicines ENABLE ROW LEVEL SECURITY;`
- [L115](../../supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql#L115) — `ALTER TABLE public.pharmacy_prescriptions ENABLE ROW LEVEL SECURITY;`
- [L116](../../supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql#L116) — `ALTER TABLE public.pharmacy_dispensing_events ENABLE ROW LEVEL SECURITY;`
- [L117](../../supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql#L117) — `ALTER TABLE public.pharmacy_stock_batches ENABLE ROW LEVEL SECURITY;`
- [L120](../../supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql#L120) — `CREATE POLICY "pharmacy_members_read_medicines" ON public.pharmacy_medicines FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));`
- [L123](../../supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql#L123) — `CREATE POLICY "pharmacy_manage_medicines" ON public.pharmacy_medicines FOR ALL TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner','admin','pharmacist']) AND public.has_store_access(organization_id, store_id)) WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin','pharmacist']) AND public.has_store_access(organization_id, store_id));`
- [L131](../../supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql#L131) — `CREATE POLICY "pharmacy_members_read_prescriptions" ON public.pharmacy_prescriptions FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));`
- [L134](../../supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql#L134) — `CREATE POLICY "pharmacy_manage_prescriptions" ON public.pharmacy_prescriptions FOR ALL TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner','admin','pharmacist']) AND public.has_store_access(organization_id, store_id)) WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin','pharmacist']) AND public.has_store_access(organization_id, store_id));`
- [L143](../../supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql#L143) — `CREATE POLICY "pharmacy_members_read_dispensing" ON public.pharmacy_dispensing_events FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));`
- [L146](../../supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql#L146) — `CREATE POLICY "pharmacy_manage_dispensing" ON public.pharmacy_dispensing_events FOR ALL TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner','admin','pharmacist']) AND public.has_store_access(organization_id, store_id)) WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin','pharmacist']) AND public.has_store_access(organization_id, store_id));`
- [L154](../../supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql#L154) — `CREATE POLICY "pharmacy_members_read_stock_batches" ON public.pharmacy_stock_batches FOR SELECT TO authenticated USING (public.has_store_access(organization_id, store_id));`
- [L157](../../supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql#L157) — `CREATE POLICY "pharmacy_manage_stock_batches" ON public.pharmacy_stock_batches FOR ALL TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner','admin','pharmacist']) AND public.has_store_access(organization_id, store_id)) WITH CHECK (public.has_org_role(organization_id, ARRAY['owner','admin','pharmacist']) AND public.has_store_access(organization_id, store_id));`
- [L165](../../supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql#L165) — `GRANT SELECT ON public.pharmacy_medicines, public.pharmacy_prescriptions, public.pharmacy_dispensing_events, public.pharmacy_stock_batches TO authenticated;`
- [L167](../../supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql#L167) — `GRANT INSERT, UPDATE, DELETE ON public.pharmacy_medicines, public.pharmacy_prescriptions, public.pharmacy_dispensing_events, public.pharmacy_stock_batches TO authenticated;`
- [L179](../../supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql#L179) — `CREATE OR REPLACE FUNCTION public.reject_pharmacy_dispensing_mutation()`

## [20261230000002_mobile_workspace_invoice.sql](../../supabase/migrations/20261230000002_mobile_workspace_invoice.sql)

- [L9](../../supabase/migrations/20261230000002_mobile_workspace_invoice.sql#L9) — `CREATE FUNCTION public.get_mobile_workspace( p_organization_id uuid, p_store_id uuid, p_search text DEFAULT '', p_offset integer DEFAULT 0 )`
- [L161](../../supabase/migrations/20261230000002_mobile_workspace_invoice.sql#L161) — `REVOKE ALL ON FUNCTION public.get_mobile_workspace(uuid, uuid, text, integer) FROM PUBLIC, anon;`
- [L162](../../supabase/migrations/20261230000002_mobile_workspace_invoice.sql#L162) — `GRANT EXECUTE ON FUNCTION public.get_mobile_workspace(uuid, uuid, text, integer) TO authenticated;`
- [L164](../../supabase/migrations/20261230000002_mobile_workspace_invoice.sql#L164) — `CREATE FUNCTION public.get_mobile_invoice( p_organization_id uuid, p_store_id uuid, p_sale_id uuid )`
- [L209](../../supabase/migrations/20261230000002_mobile_workspace_invoice.sql#L209) — `REVOKE ALL ON FUNCTION public.get_mobile_invoice(uuid, uuid, uuid) FROM PUBLIC, anon;`
- [L210](../../supabase/migrations/20261230000002_mobile_workspace_invoice.sql#L210) — `GRANT EXECUTE ON FUNCTION public.get_mobile_invoice(uuid, uuid, uuid) TO authenticated;`

## [20261230000003_workspace_pharmacy_industry.sql](../../supabase/migrations/20261230000003_workspace_pharmacy_industry.sql)

- [L21](../../supabase/migrations/20261230000003_workspace_pharmacy_industry.sql#L21) — `CREATE OR REPLACE FUNCTION public.provision_workspace(p_input jsonb)`
- [L68](../../supabase/migrations/20261230000003_workspace_pharmacy_industry.sql#L68) — `REVOKE ALL ON FUNCTION public.provision_workspace(jsonb) FROM PUBLIC,anon;`
- [L69](../../supabase/migrations/20261230000003_workspace_pharmacy_industry.sql#L69) — `GRANT EXECUTE ON FUNCTION public.provision_workspace(jsonb) TO authenticated;`

## [20261231000001_performance_indexes.sql](../../supabase/migrations/20261231000001_performance_indexes.sql)


## [20261231000002_subscription_checkout_payment.sql](../../supabase/migrations/20261231000002_subscription_checkout_payment.sql)

- [L18](../../supabase/migrations/20261231000002_subscription_checkout_payment.sql#L18) — `CREATE TABLE IF NOT EXISTS public.subscription_checkout_orders`
- [L37](../../supabase/migrations/20261231000002_subscription_checkout_payment.sql#L37) — `ALTER TABLE public.subscription_checkout_orders ENABLE ROW LEVEL SECURITY;`
- [L38](../../supabase/migrations/20261231000002_subscription_checkout_payment.sql#L38) — `CREATE POLICY subscription_checkout_orders_org_read ON public.subscription_checkout_orders FOR SELECT TO authenticated USING (public.has_store_access( organization_id, (SELECT id FROM public.stores WHERE organization_id = subscription_checkout_orders.organization_id LIMIT 1) ) OR public.is_platform_admin());`
- [L44](../../supabase/migrations/20261231000002_subscription_checkout_payment.sql#L44) — `REVOKE ALL ON TABLE public.subscription_checkout_orders FROM PUBLIC, anon, authenticated;`
- [L45](../../supabase/migrations/20261231000002_subscription_checkout_payment.sql#L45) — `GRANT SELECT ON TABLE public.subscription_checkout_orders TO authenticated;`
- [L47](../../supabase/migrations/20261231000002_subscription_checkout_payment.sql#L47) — `CREATE TABLE IF NOT EXISTS public.subscription_payment_events`
- [L61](../../supabase/migrations/20261231000002_subscription_checkout_payment.sql#L61) — `ALTER TABLE public.subscription_payment_events ENABLE ROW LEVEL SECURITY;`
- [L62](../../supabase/migrations/20261231000002_subscription_checkout_payment.sql#L62) — `CREATE POLICY subscription_payment_events_org_read ON public.subscription_payment_events FOR SELECT TO authenticated USING (public.is_platform_admin() OR public.has_store_access( organization_id, (SELECT id FROM public.stores WHERE organization_id = subscription_payment_events.organization_id LIMIT 1) ));`
- [L69](../../supabase/migrations/20261231000002_subscription_checkout_payment.sql#L69) — `REVOKE ALL ON TABLE public.subscription_payment_events FROM PUBLIC, anon, authenticated;`
- [L70](../../supabase/migrations/20261231000002_subscription_checkout_payment.sql#L70) — `GRANT SELECT ON TABLE public.subscription_payment_events TO authenticated;`
- [L73](../../supabase/migrations/20261231000002_subscription_checkout_payment.sql#L73) — `CREATE OR REPLACE FUNCTION public.create_subscription_checkout_order( p_organization_id uuid, p_plan_id text, p_plan_version integer, p_amount_paise bigint, p_gst_paise bigint, p_total_paise bigint, p_idempotency_key uuid, p_request_hash text )`
- [L158](../../supabase/migrations/20261231000002_subscription_checkout_payment.sql#L158) — `REVOKE ALL ON FUNCTION public.create_subscription_checkout_order(uuid,text,integer,bigint,bigint,bigint,uuid,text) FROM PUBLIC, anon;`
- [L159](../../supabase/migrations/20261231000002_subscription_checkout_payment.sql#L159) — `GRANT EXECUTE ON FUNCTION public.create_subscription_checkout_order(uuid,text,integer,bigint,bigint,bigint,uuid,text) TO authenticated;`
- [L162](../../supabase/migrations/20261231000002_subscription_checkout_payment.sql#L162) — `CREATE OR REPLACE FUNCTION public.record_subscription_payment_event( p_organization_id uuid, p_provider_order_id text, p_provider_payment_id text, p_event_id text, p_event_type text, p_amount_paise bigint, p_status text, p_payload jsonb )`
- [L242](../../supabase/migrations/20261231000002_subscription_checkout_payment.sql#L242) — `REVOKE ALL ON FUNCTION public.record_subscription_payment_event(uuid,text,text,text,text,bigint,text,jsonb) FROM PUBLIC, anon;`
- [L243](../../supabase/migrations/20261231000002_subscription_checkout_payment.sql#L243) — `GRANT EXECUTE ON FUNCTION public.record_subscription_payment_event(uuid,text,text,text,text,bigint,text,jsonb) TO authenticated;`

## [20261231000003_subscription_payment_authority.sql](../../supabase/migrations/20261231000003_subscription_payment_authority.sql)

- [L25](../../supabase/migrations/20261231000003_subscription_payment_authority.sql#L25) — `DROP POLICY IF EXISTS subscription_checkout_orders_org_read ON public.subscription_checkout_orders;`
- [L26](../../supabase/migrations/20261231000003_subscription_payment_authority.sql#L26) — `DROP POLICY IF EXISTS subscription_payment_events_org_read ON public.subscription_payment_events;`
- [L28](../../supabase/migrations/20261231000003_subscription_payment_authority.sql#L28) — `CREATE POLICY subscription_checkout_orders_owner_read ON public.subscription_checkout_orders FOR SELECT TO authenticated USING ( public.is_platform_admin() OR public.has_org_role(organization_id, ARRAY['owner', 'admin']) );`
- [L35](../../supabase/migrations/20261231000003_subscription_payment_authority.sql#L35) — `CREATE POLICY subscription_payment_events_owner_read ON public.subscription_payment_events FOR SELECT TO authenticated USING ( public.is_platform_admin() OR public.has_org_role(organization_id, ARRAY['owner', 'admin']) );`
- [L42](../../supabase/migrations/20261231000003_subscription_payment_authority.sql#L42) — `REVOKE ALL ON TABLE public.subscription_checkout_orders FROM PUBLIC, anon, authenticated;`
- [L43](../../supabase/migrations/20261231000003_subscription_payment_authority.sql#L43) — `GRANT SELECT ON TABLE public.subscription_checkout_orders TO authenticated;`
- [L45](../../supabase/migrations/20261231000003_subscription_payment_authority.sql#L45) — `REVOKE ALL ON TABLE public.subscription_payment_events FROM PUBLIC, anon, authenticated;`
- [L47](../../supabase/migrations/20261231000003_subscription_payment_authority.sql#L47) — `GRANT SELECT ( id, organization_id, provider_order_id, provider_payment_id, event_id, event_type, amount_paise, status, created_at ) ON TABLE public.subscription_payment_events TO authenticated;`
- [L54](../../supabase/migrations/20261231000003_subscription_payment_authority.sql#L54) — `GRANT SELECT, INSERT ON TABLE public.integration_events TO service_role;`
- [L102](../../supabase/migrations/20261231000003_subscription_payment_authority.sql#L102) — `DROP FUNCTION IF EXISTS public.create_subscription_checkout_order(uuid,text,integer,bigint,bigint,bigint,uuid,text);`
- [L104](../../supabase/migrations/20261231000003_subscription_payment_authority.sql#L104) — `CREATE OR REPLACE FUNCTION public.create_subscription_checkout_order( p_organization_id uuid, p_plan_id text, p_plan_version integer, p_idempotency_key uuid )`
- [L258](../../supabase/migrations/20261231000003_subscription_payment_authority.sql#L258) — `REVOKE ALL ON FUNCTION public.create_subscription_checkout_order(uuid,text,integer,uuid) FROM PUBLIC, anon, authenticated;`
- [L259](../../supabase/migrations/20261231000003_subscription_payment_authority.sql#L259) — `GRANT EXECUTE ON FUNCTION public.create_subscription_checkout_order(uuid,text,integer,uuid) TO service_role;`
- [L260](../../supabase/migrations/20261231000003_subscription_payment_authority.sql#L260) — `GRANT EXECUTE ON FUNCTION public.create_subscription_checkout_order(uuid,text,integer,uuid) TO authenticated;`
- [L265](../../supabase/migrations/20261231000003_subscription_payment_authority.sql#L265) — `DROP FUNCTION IF EXISTS public.record_subscription_payment_event(uuid,text,text,text,text,bigint,text,jsonb);`
- [L267](../../supabase/migrations/20261231000003_subscription_payment_authority.sql#L267) — `CREATE OR REPLACE FUNCTION public.record_subscription_payment_event( p_organization_id uuid, p_provider_order_id text, p_provider_payment_id text, p_event_id text, p_event_type text, p_amount_paise bigint, p_status text, p_payload jsonb )`
- [L429](../../supabase/migrations/20261231000003_subscription_payment_authority.sql#L429) — `REVOKE ALL ON FUNCTION public.record_subscription_payment_event(uuid,text,text,text,text,bigint,text,jsonb) FROM PUBLIC, anon, authenticated;`
- [L430](../../supabase/migrations/20261231000003_subscription_payment_authority.sql#L430) — `GRANT EXECUTE ON FUNCTION public.record_subscription_payment_event(uuid,text,text,text,text,bigint,text,jsonb) TO service_role;`

## [20261231000004_eligible_lot_stock.sql](../../supabase/migrations/20261231000004_eligible_lot_stock.sql)

- [L43](../../supabase/migrations/20261231000004_eligible_lot_stock.sql#L43) — `CREATE OR REPLACE FUNCTION public.set_inventory_batch_quarantine( p_organization_id uuid, p_store_id uuid, p_batch_id uuid, p_quarantined boolean, p_reason text )`
- [L97](../../supabase/migrations/20261231000004_eligible_lot_stock.sql#L97) — `REVOKE ALL ON FUNCTION public.set_inventory_batch_quarantine(uuid,uuid,uuid,boolean,text) FROM PUBLIC, anon, authenticated;`
- [L98](../../supabase/migrations/20261231000004_eligible_lot_stock.sql#L98) — `GRANT EXECUTE ON FUNCTION public.set_inventory_batch_quarantine(uuid,uuid,uuid,boolean,text) TO authenticated;`
- [L102](../../supabase/migrations/20261231000004_eligible_lot_stock.sql#L102) — `CREATE OR REPLACE FUNCTION public.mark_sale_stock_purpose()`
- [L119](../../supabase/migrations/20261231000004_eligible_lot_stock.sql#L119) — `REVOKE ALL ON FUNCTION public.mark_sale_stock_purpose() FROM PUBLIC, anon, authenticated;`
- [L141](../../supabase/migrations/20261231000004_eligible_lot_stock.sql#L141) — `CREATE OR REPLACE FUNCTION public.consume_stock_batches( p_organization_id uuid, p_store_id uuid, p_product_id uuid, p_quantity numeric, p_to_store_id uuid DEFAULT NULL )`
- [L233](../../supabase/migrations/20261231000004_eligible_lot_stock.sql#L233) — `REVOKE ALL ON FUNCTION public.consume_stock_batches(uuid,uuid,uuid,numeric,uuid) FROM PUBLIC, anon, authenticated;`
- [L245](../../supabase/migrations/20261231000004_eligible_lot_stock.sql#L245) — `CREATE OR REPLACE FUNCTION public.get_expiring_batches( p_organization_id uuid, p_store_id uuid, p_within_days integer DEFAULT 30 )`
- [L281](../../supabase/migrations/20261231000004_eligible_lot_stock.sql#L281) — `REVOKE ALL ON FUNCTION public.get_expiring_batches(uuid,uuid,integer) FROM PUBLIC, anon;`
- [L282](../../supabase/migrations/20261231000004_eligible_lot_stock.sql#L282) — `GRANT EXECUTE ON FUNCTION public.get_expiring_batches(uuid,uuid,integer) TO authenticated;`

## [20261231000005_pharmacy_dispense_authority.sql](../../supabase/migrations/20261231000005_pharmacy_dispense_authority.sql)

- [L22](../../supabase/migrations/20261231000005_pharmacy_dispense_authority.sql#L22) — `REVOKE INSERT, UPDATE, DELETE ON public.pharmacy_stock_batches FROM authenticated;`
- [L23](../../supabase/migrations/20261231000005_pharmacy_dispense_authority.sql#L23) — `REVOKE INSERT, UPDATE, DELETE ON public.pharmacy_dispensing_events FROM authenticated;`
- [L26](../../supabase/migrations/20261231000005_pharmacy_dispense_authority.sql#L26) — `DROP POLICY IF EXISTS pharmacy_manage_stock_batches ON public.pharmacy_stock_batches;`
- [L27](../../supabase/migrations/20261231000005_pharmacy_dispense_authority.sql#L27) — `DROP POLICY IF EXISTS pharmacy_manage_dispensing ON public.pharmacy_dispensing_events;`
- [L53](../../supabase/migrations/20261231000005_pharmacy_dispense_authority.sql#L53) — `CREATE OR REPLACE FUNCTION public.guard_pharmacy_stock_batch_write()`
- [L115](../../supabase/migrations/20261231000005_pharmacy_dispense_authority.sql#L115) — `REVOKE ALL ON FUNCTION public.guard_pharmacy_stock_batch_write() FROM PUBLIC, anon, authenticated;`
- [L118](../../supabase/migrations/20261231000005_pharmacy_dispense_authority.sql#L118) — `CREATE OR REPLACE FUNCTION public.sync_pharmacy_stock_batch_from_inventory()`
- [L144](../../supabase/migrations/20261231000005_pharmacy_dispense_authority.sql#L144) — `REVOKE ALL ON FUNCTION public.sync_pharmacy_stock_batch_from_inventory() FROM PUBLIC, anon, authenticated;`
- [L148](../../supabase/migrations/20261231000005_pharmacy_dispense_authority.sql#L148) — `CREATE OR REPLACE FUNCTION public.record_pharmacy_stock_batch_metadata( p_organization_id uuid, p_store_id uuid, p_medicine_id uuid, p_inventory_batch_id uuid, p_manufacture_date date DEFAULT NULL, p_cost_basis numeric(14,4) DEFAULT NULL )`
- [L233](../../supabase/migrations/20261231000005_pharmacy_dispense_authority.sql#L233) — `REVOKE ALL ON FUNCTION public.record_pharmacy_stock_batch_metadata(uuid,uuid,uuid,uuid,date,numeric) FROM PUBLIC, anon, authenticated;`
- [L234](../../supabase/migrations/20261231000005_pharmacy_dispense_authority.sql#L234) — `GRANT EXECUTE ON FUNCTION public.record_pharmacy_stock_batch_metadata(uuid,uuid,uuid,uuid,date,numeric) TO authenticated;`
- [L240](../../supabase/migrations/20261231000005_pharmacy_dispense_authority.sql#L240) — `CREATE OR REPLACE FUNCTION public.record_pharmacy_dispensing_event( p_organization_id uuid, p_store_id uuid, p_prescription_id uuid, p_sale_id uuid, p_medicine_name text, p_batch_number text, p_quantity_dispensed numeric(14,4), p_expiry_date date DEFAULT NULL, p_notes text DEFAULT NULL )`
- [L428](../../supabase/migrations/20261231000005_pharmacy_dispense_authority.sql#L428) — `REVOKE ALL ON FUNCTION public.record_pharmacy_dispensing_event(uuid,uuid,uuid,uuid,text,text,numeric,date,text) FROM PUBLIC, anon, authenticated;`
- [L429](../../supabase/migrations/20261231000005_pharmacy_dispense_authority.sql#L429) — `GRANT EXECUTE ON FUNCTION public.record_pharmacy_dispensing_event(uuid,uuid,uuid,uuid,text,text,numeric,date,text) TO authenticated;`

## [20270101000001_restaurant_qr_customer_ordering.sql](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql)

- [L12](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L12) — `CREATE TABLE IF NOT EXISTS public.restaurant_floors`
- [L27](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L27) — `CREATE TABLE IF NOT EXISTS public.restaurant_tables`
- [L46](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L46) — `CREATE TABLE IF NOT EXISTS public.qr_tokens`
- [L76](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L76) — `CREATE TABLE IF NOT EXISTS public.dining_sessions`
- [L105](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L105) — `CREATE TABLE IF NOT EXISTS public.guest_sessions`
- [L127](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L127) — `CREATE TABLE IF NOT EXISTS public.service_request_types`
- [L147](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L147) — `CREATE TABLE IF NOT EXISTS public.service_requests`
- [L184](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L184) — `ALTER TABLE public.restaurant_floors ENABLE ROW LEVEL SECURITY;`
- [L185](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L185) — `ALTER TABLE public.restaurant_tables ENABLE ROW LEVEL SECURITY;`
- [L186](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L186) — `ALTER TABLE public.qr_tokens ENABLE ROW LEVEL SECURITY;`
- [L187](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L187) — `ALTER TABLE public.dining_sessions ENABLE ROW LEVEL SECURITY;`
- [L188](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L188) — `ALTER TABLE public.guest_sessions ENABLE ROW LEVEL SECURITY;`
- [L189](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L189) — `ALTER TABLE public.service_request_types ENABLE ROW LEVEL SECURITY;`
- [L190](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L190) — `ALTER TABLE public.service_requests ENABLE ROW LEVEL SECURITY;`
- [L193](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L193) — `CREATE POLICY restaurant_floors_read ON public.restaurant_floors FOR SELECT TO authenticated USING (public.is_active_member(organization_id));`
- [L195](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L195) — `CREATE POLICY restaurant_tables_read ON public.restaurant_tables FOR SELECT TO authenticated USING (public.is_active_member(organization_id));`
- [L199](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L199) — `CREATE POLICY qr_tokens_public_read ON public.qr_tokens FOR SELECT TO anon USING (is_active = true AND (expires_at IS NULL OR expires_at > now()));`
- [L201](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L201) — `CREATE POLICY qr_tokens_read ON public.qr_tokens FOR SELECT TO authenticated USING (public.is_active_member(organization_id));`
- [L203](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L203) — `CREATE POLICY dining_sessions_read ON public.dining_sessions FOR SELECT TO authenticated USING (public.is_active_member(organization_id));`
- [L205](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L205) — `CREATE POLICY dining_sessions_insert ON public.dining_sessions FOR INSERT TO authenticated WITH CHECK (public.is_active_member(organization_id));`
- [L207](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L207) — `CREATE POLICY dining_sessions_update ON public.dining_sessions FOR UPDATE TO authenticated USING (public.is_active_member(organization_id)) WITH CHECK (public.is_active_member(organization_id));`
- [L210](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L210) — `CREATE POLICY guest_sessions_read ON public.guest_sessions FOR SELECT TO authenticated USING (public.is_active_member(organization_id));`
- [L212](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L212) — `CREATE POLICY service_request_types_read ON public.service_request_types FOR SELECT TO authenticated USING (public.is_active_member(organization_id));`
- [L216](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L216) — `CREATE POLICY restaurant_floors_manage ON public.restaurant_floors FOR ALL TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner', 'admin'])) WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));`
- [L219](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L219) — `CREATE POLICY restaurant_tables_manage ON public.restaurant_tables FOR ALL TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner', 'admin'])) WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));`
- [L222](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L222) — `CREATE POLICY qr_tokens_manage ON public.qr_tokens FOR ALL TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner', 'admin'])) WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));`
- [L225](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L225) — `CREATE POLICY service_request_types_manage ON public.service_request_types FOR ALL TO authenticated USING (public.has_org_role(organization_id, ARRAY['owner', 'admin'])) WITH CHECK (public.has_org_role(organization_id, ARRAY['owner', 'admin']));`
- [L230](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L230) — `GRANT SELECT ON public.restaurant_floors, public.restaurant_tables, public.qr_tokens, public.dining_sessions, public.guest_sessions, public.service_request_types, public.service_requests TO authenticated;`
- [L233](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L233) — `GRANT SELECT ON public.qr_tokens TO anon;`
- [L234](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L234) — `GRANT INSERT, UPDATE, DELETE ON public.restaurant_floors, public.restaurant_tables, public.qr_tokens, public.service_request_types TO authenticated;`
- [L236](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L236) — `GRANT INSERT ON public.dining_sessions, public.guest_sessions TO authenticated;`
- [L237](../../supabase/migrations/20270101000001_restaurant_qr_customer_ordering.sql#L237) — `GRANT UPDATE ON public.dining_sessions TO authenticated;`

## [20270102000001_restaurant_qr_rpcs.sql](../../supabase/migrations/20270102000001_restaurant_qr_rpcs.sql)

- [L14](../../supabase/migrations/20270102000001_restaurant_qr_rpcs.sql#L14) — `CREATE OR REPLACE FUNCTION public.qr_token_lookup(p_token text)`
- [L64](../../supabase/migrations/20270102000001_restaurant_qr_rpcs.sql#L64) — `REVOKE ALL ON FUNCTION public.qr_token_lookup(text) FROM PUBLIC, anon, authenticated;`
- [L65](../../supabase/migrations/20270102000001_restaurant_qr_rpcs.sql#L65) — `GRANT EXECUTE ON FUNCTION public.qr_token_lookup(text) TO anon, authenticated;`
- [L69](../../supabase/migrations/20270102000001_restaurant_qr_rpcs.sql#L69) — `CREATE OR REPLACE FUNCTION public.validate_qr_token(p_token text)`
- [L143](../../supabase/migrations/20270102000001_restaurant_qr_rpcs.sql#L143) — `REVOKE ALL ON FUNCTION public.validate_qr_token(text) FROM PUBLIC, anon, authenticated;`
- [L144](../../supabase/migrations/20270102000001_restaurant_qr_rpcs.sql#L144) — `GRANT EXECUTE ON FUNCTION public.validate_qr_token(text) TO anon, authenticated;`
- [L148](../../supabase/migrations/20270102000001_restaurant_qr_rpcs.sql#L148) — `CREATE OR REPLACE FUNCTION public.join_dining_session( p_session_code text, p_display_name text, p_guest_token text DEFAULT NULL )`
- [L251](../../supabase/migrations/20270102000001_restaurant_qr_rpcs.sql#L251) — `REVOKE ALL ON FUNCTION public.join_dining_session(text,text,text) FROM PUBLIC, anon, authenticated;`
- [L252](../../supabase/migrations/20270102000001_restaurant_qr_rpcs.sql#L252) — `GRANT EXECUTE ON FUNCTION public.join_dining_session(text,text,text) TO anon, authenticated;`
- [L256](../../supabase/migrations/20270102000001_restaurant_qr_rpcs.sql#L256) — `GRANT SELECT ON public.restaurant_tables, public.stores, public.organizations, public.dining_sessions, public.guest_sessions TO anon, authenticated;`
- [L258](../../supabase/migrations/20270102000001_restaurant_qr_rpcs.sql#L258) — `GRANT INSERT ON public.guest_sessions TO anon, authenticated;`
- [L261](../../supabase/migrations/20270102000001_restaurant_qr_rpcs.sql#L261) — `CREATE POLICY qr_public_tables_read ON public.restaurant_tables FOR SELECT TO anon USING (is_active = true AND EXISTS ( SELECT 1 FROM public.qr_tokens qt WHERE qt.restaurant_table_id = restaurant_tables.id AND qt.organization_id = restaurant_tables.organization_id AND qt.is_active = true AND (qt.expires_at IS NULL OR qt.expires_at > now()) ));`
- [L270](../../supabase/migrations/20270102000001_restaurant_qr_rpcs.sql#L270) — `CREATE POLICY qr_public_stores_read ON public.stores FOR SELECT TO anon USING (is_active = true);`
- [L273](../../supabase/migrations/20270102000001_restaurant_qr_rpcs.sql#L273) — `CREATE POLICY qr_public_orgs_read ON public.organizations FOR SELECT TO anon USING (true);`
- [L276](../../supabase/migrations/20270102000001_restaurant_qr_rpcs.sql#L276) — `CREATE POLICY qr_public_sessions_read ON public.dining_sessions FOR SELECT TO anon USING (status = 'open' AND (expires_at IS NULL OR expires_at > now()));`
- [L279](../../supabase/migrations/20270102000001_restaurant_qr_rpcs.sql#L279) — `CREATE POLICY qr_public_guest_insert ON public.guest_sessions FOR INSERT TO anon WITH CHECK (true);`
- [L281](../../supabase/migrations/20270102000001_restaurant_qr_rpcs.sql#L281) — `CREATE POLICY qr_guest_insert ON public.guest_sessions FOR INSERT TO authenticated WITH CHECK (public.is_active_member(organization_id));`
- [L283](../../supabase/migrations/20270102000001_restaurant_qr_rpcs.sql#L283) — `CREATE POLICY qr_public_guest_read ON public.guest_sessions FOR SELECT TO anon USING (status = 'active');`

## [20270103000001_restaurant_customer_orders.sql](../../supabase/migrations/20270103000001_restaurant_customer_orders.sql)

- [L10](../../supabase/migrations/20270103000001_restaurant_customer_orders.sql#L10) — `CREATE TABLE IF NOT EXISTS public.restaurant_customer_orders`
- [L52](../../supabase/migrations/20270103000001_restaurant_customer_orders.sql#L52) — `CREATE TABLE IF NOT EXISTS public.restaurant_customer_order_items`
- [L78](../../supabase/migrations/20270103000001_restaurant_customer_orders.sql#L78) — `ALTER TABLE public.restaurant_customer_orders ENABLE ROW LEVEL SECURITY;`
- [L79](../../supabase/migrations/20270103000001_restaurant_customer_orders.sql#L79) — `ALTER TABLE public.restaurant_customer_order_items ENABLE ROW LEVEL SECURITY;`
- [L82](../../supabase/migrations/20270103000001_restaurant_customer_orders.sql#L82) — `CREATE POLICY restaurant_customer_orders_read ON public.restaurant_customer_orders FOR SELECT TO authenticated USING (public.is_active_member(organization_id));`
- [L84](../../supabase/migrations/20270103000001_restaurant_customer_orders.sql#L84) — `CREATE POLICY restaurant_customer_order_items_read ON public.restaurant_customer_order_items FOR SELECT TO authenticated USING (public.is_active_member(organization_id));`
- [L88](../../supabase/migrations/20270103000001_restaurant_customer_orders.sql#L88) — `CREATE POLICY restaurant_customer_orders_manage ON public.restaurant_customer_orders FOR ALL TO authenticated USING (public.is_active_member(organization_id)) WITH CHECK (public.is_active_member(organization_id));`
- [L91](../../supabase/migrations/20270103000001_restaurant_customer_orders.sql#L91) — `CREATE POLICY restaurant_customer_order_items_manage ON public.restaurant_customer_order_items FOR ALL TO authenticated USING (public.is_active_member(organization_id)) WITH CHECK (public.is_active_member(organization_id));`
- [L96](../../supabase/migrations/20270103000001_restaurant_customer_orders.sql#L96) — `GRANT SELECT ON public.restaurant_customer_orders, public.restaurant_customer_order_items TO authenticated;`
- [L97](../../supabase/migrations/20270103000001_restaurant_customer_orders.sql#L97) — `GRANT INSERT, UPDATE, DELETE ON public.restaurant_customer_orders, public.restaurant_customer_order_items TO authenticated;`

## [20270104000001_restaurant_customer_order_rpcs.sql](../../supabase/migrations/20270104000001_restaurant_customer_order_rpcs.sql)

- [L15](../../supabase/migrations/20270104000001_restaurant_customer_order_rpcs.sql#L15) — `CREATE OR REPLACE FUNCTION public.place_customer_order( p_guest_token text, p_customer_name text, p_customer_phone text DEFAULT NULL, p_payment_method text DEFAULT 'cash', p_items jsonb DEFAULT '[]'::jsonb, p_idempotency_key uuid DEFAULT gen_random_uuid() )`
- [L200](../../supabase/migrations/20270104000001_restaurant_customer_order_rpcs.sql#L200) — `REVOKE ALL ON FUNCTION public.place_customer_order(text,text,text,text,jsonb,uuid) FROM PUBLIC, anon, authenticated;`
- [L201](../../supabase/migrations/20270104000001_restaurant_customer_order_rpcs.sql#L201) — `GRANT EXECUTE ON FUNCTION public.place_customer_order(text,text,text,text,jsonb,uuid) TO anon, authenticated;`
- [L204](../../supabase/migrations/20270104000001_restaurant_customer_order_rpcs.sql#L204) — `CREATE OR REPLACE FUNCTION public.confirm_customer_order( p_order_id uuid, p_actor_id uuid )`
- [L250](../../supabase/migrations/20270104000001_restaurant_customer_order_rpcs.sql#L250) — `REVOKE ALL ON FUNCTION public.confirm_customer_order(uuid,uuid) FROM PUBLIC, anon, authenticated;`
- [L251](../../supabase/migrations/20270104000001_restaurant_customer_order_rpcs.sql#L251) — `GRANT EXECUTE ON FUNCTION public.confirm_customer_order(uuid,uuid) TO authenticated;`

## [20270105000001_restaurant_public_menu_read.sql](../../supabase/migrations/20270105000001_restaurant_public_menu_read.sql)

- [L14](../../supabase/migrations/20270105000001_restaurant_public_menu_read.sql#L14) — `GRANT SELECT ON public.products TO anon;`
- [L15](../../supabase/migrations/20270105000001_restaurant_public_menu_read.sql#L15) — `GRANT SELECT ON public.menu_categories TO anon;`
- [L17](../../supabase/migrations/20270105000001_restaurant_public_menu_read.sql#L17) — `CREATE POLICY public_products_menu_read ON public.products FOR SELECT TO anon USING (is_active = true AND available = true);`
- [L20](../../supabase/migrations/20270105000001_restaurant_public_menu_read.sql#L20) — `CREATE POLICY public_menu_categories_read ON public.menu_categories FOR SELECT TO anon USING (is_active = true);`

## [20270106000001_restaurant_public_menu_rpc.sql](../../supabase/migrations/20270106000001_restaurant_public_menu_rpc.sql)

- [L11](../../supabase/migrations/20270106000001_restaurant_public_menu_rpc.sql#L11) — `CREATE OR REPLACE FUNCTION public.get_public_menu(p_session_code text)`
- [L48](../../supabase/migrations/20270106000001_restaurant_public_menu_rpc.sql#L48) — `REVOKE ALL ON FUNCTION public.get_public_menu(text) FROM PUBLIC, anon, authenticated;`
- [L49](../../supabase/migrations/20270106000001_restaurant_public_menu_rpc.sql#L49) — `GRANT EXECUTE ON FUNCTION public.get_public_menu(text) TO anon, authenticated;`

## [20270107000001_restaurant_public_menu_modifiers.sql](../../supabase/migrations/20270107000001_restaurant_public_menu_modifiers.sql)

- [L13](../../supabase/migrations/20270107000001_restaurant_public_menu_modifiers.sql#L13) — `GRANT SELECT ON public.modifier_groups TO anon;`
- [L15](../../supabase/migrations/20270107000001_restaurant_public_menu_modifiers.sql#L15) — `CREATE POLICY public_modifier_groups_menu_read ON public.modifier_groups FOR SELECT TO anon USING (EXISTS ( SELECT 1 FROM public.products p WHERE p.organization_id = modifier_groups.organization_id AND p.id = modifier_groups.menu_item_id AND p.is_active = true AND p.available = true ));`
- [L24](../../supabase/migrations/20270107000001_restaurant_public_menu_modifiers.sql#L24) — `DROP FUNCTION IF EXISTS public.get_public_menu(text);`
- [L26](../../supabase/migrations/20270107000001_restaurant_public_menu_modifiers.sql#L26) — `CREATE OR REPLACE FUNCTION public.get_public_menu(p_session_code text)`
- [L80](../../supabase/migrations/20270107000001_restaurant_public_menu_modifiers.sql#L80) — `REVOKE ALL ON FUNCTION public.get_public_menu(text) FROM PUBLIC, anon, authenticated;`
- [L81](../../supabase/migrations/20270107000001_restaurant_public_menu_modifiers.sql#L81) — `GRANT EXECUTE ON FUNCTION public.get_public_menu(text) TO anon, authenticated;`
