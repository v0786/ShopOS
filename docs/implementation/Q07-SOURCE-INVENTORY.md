# Q07 — Source inventory (static AST and SQL declaration index)

Pinned baseline: aada1c74bd65527010077b9a566e424f07684234. Every retrieved TS/TSX/JS file parsed using TypeScript AST; every SQL file scanned for CREATE declarations. This index records named implementation declarations and direct import references, not proven runtime calls or availability; same-name declarations and no inbound import are review candidates, not duplicate/unused proof. Dynamically selected routes, re-exports, tests and indirect consumers require manual tracing. All unproven items remain UNVERIFIED; see Q07-SOURCE-AUDIT.md for traced findings.

| Source path | Lines | Owner | Named symbols (line) | Direct inbound source files | Relative imports |
|---|---:|---|---|---:|---:|
| `src/app/App.tsx` | 195 | app | applyStoredTheme@27, App@36, AppRoutes@40, toggleTheme@93, WorkspaceRoute@145 | 3 | 29 |
| `src/app/LazyRoute.test.tsx` | 43 | app | Loading@11, Received@30 | 0 | 1 |
| `src/app/LazyRoute.tsx` | 64 | app | resolveComponent@22, LazyRoute@35 | 2 | 3 |
| `src/app/accessibility.test.tsx` | 127 | app | renderDashboard@23 | 0 | 6 |
| `src/app/platform.test.tsx` | 67 | app | — | 0 | 2 |
| `src/app/providers/workspace-provider.tsx` | 81 | app | useWorkspace@18, loadSelection@23, WorkspaceProvider@31, refresh@50 | 15 | 3 |
| `src/app/router.tsx` | 58 | app | RouterProvider@19, onPopState@36, useRouter@45, useNavigate@51, usePathname@55 | 20 | 0 |
| `src/app/routes/dashboard.tsx` | 151 | app | DashboardRoute@11, BranchReport@69, retry@93 | 2 | 8 |
| `src/app/routes/forgot-password.tsx` | 87 | app | ForgotPasswordRoute@15, handleSubmit@22 | 0 | 7 |
| `src/app/routes/landing.tsx` | 154 | app | LandingRoute@26 | 0 | 4 |
| `src/app/routes/login.tsx` | 117 | app | LoginRoute@15, handleSubmit@23 | 1 | 7 |
| `src/app/routes/onboarding.tsx` | 175 | app | toggle@14, OnboardingRoute@18, submit@51 | 2 | 6 |
| `src/app/routes/platform.tsx` | 177 | app | PlatformRoute@17, reload@36, confirm@55, actionButton@80 | 1 | 8 |
| `src/app/routes/register.tsx` | 120 | app | RegisterRoute@15, handleSubmit@24 | 0 | 7 |
| `src/app/shell/Header.tsx` | 99 | app | Header@18 | 1 | 3 |
| `src/app/shell/Shell.tsx` | 77 | app | Shell@19, close@30, handleSignOut@37 | 2 | 3 |
| `src/app/shell/Sidebar.tsx` | 151 | app | Sidebar@20, handleItemClick@58 | 1 | 7 |
| `src/app/workspace.integration.test.tsx` | 328 | app | start@58, click@64, fill@68, listener@248 | 0 | 3 |
| `src/components/StatCard.tsx` | 231 | components | StatCard@52, handleClick@63, getStyle@71 | 1 | 0 |
| `src/config/env.test.ts` | 53 | config | — | 0 | 1 |
| `src/config/env.ts` | 44 | config | required@8, parsePublicEnv@16, getPublicEnv@37 | 3 | 0 |
| `src/data/clinic.test.ts` | 163 | data | queryAsUser@30, insertPatient@34 | 0 | 1 |
| `src/data/crm.test.ts` | 202 | data | q@31, createCustomerAsOwner@35 | 0 | 1 |
| `src/data/database.test.ts` | 1629 | data | queryAsUser@40, createE05aProduct@640, createE05bProduct@836, createE05bUnit@849, createE07aSale@1126, createE06aProduct@1293, stockE06aProduct@1306 | 0 | 2 |
| `src/data/export.test.ts` | 27 | data | — | 0 | 0 |
| `src/data/files.test.ts` | 196 | data | q@35, registerApexStoreFile@43 | 0 | 1 |
| `src/data/financial.test.ts` | 435 | data | queryAsUser@37, createQ03Product@43, prepareCounter@254, sell@268, postedSale@278, returnStock@295, refund@305, refundPayment@312, invoice@365 | 0 | 1 |
| `src/data/grocery.test.ts` | 595 | data | clientFor@49, createProduct@59, createPlainProduct@313, call@441 | 0 | 4 |
| `src/data/mobileAcceptance.test.ts` | 306 | data | post@50, board@58, invoice@60, invalid@62, denied@65, receipt@66, purchaseLine@69, sale@70, returned@73, stock@76, saleLine@83, check@123, repair@247, attempt@290 | 0 | 2 |
| `src/data/mobileRepairs.test.ts` | 181 | data | customer@36, post@42, board@48, file@54 | 0 | 2 |
| `src/data/notifications.test.ts` | 231 | data | q@31, enqueue@35 | 0 | 1 |
| `src/data/pharmacy.test.ts` | 86 | data | queryAsUser@36 | 0 | 1 |
| `src/data/platform.test.ts` | 147 | data | overview@23, action@29, entitled@34, add@108, addUnit@113 | 0 | 1 |
| `src/data/restaurant.test.ts` | 349 | data | clientFor@45, createCategory@56, createMenuItem@65, createIngredient@95 | 0 | 3 |
| `src/data/salon.test.ts` | 324 | data | slot@30, asUser@59, queryAsUser@61, seedSalon@66 | 0 | 2 |
| `src/data/testDb.ts` | 74 | data | readSql@6, createTestDb@9, queryAsUser@30, withTestIdentity@43 | 18 | 0 |
| `src/design-system/screens/AuthShell.tsx` | 33 | design-system | AuthShell@11 | 4 | 2 |
| `src/design-system/screens/CreateAccountScreen.tsx` | 128 | design-system | CreateAccountScreen@10, handleSubmit@21 | 1 | 6 |
| `src/design-system/screens/ForgotPasswordScreen.tsx` | 75 | design-system | ForgotPasswordScreen@9, handleSubmit@17 | 1 | 6 |
| `src/design-system/screens/LandingScreen.tsx` | 348 | design-system | LandingScreen@34 | 1 | 8 |
| `src/design-system/screens/SignInScreen.tsx` | 113 | design-system | SignInScreen@10, handleSubmit@20 | 1 | 6 |
| `src/design-system/screens/VerifyEmailScreen.tsx` | 46 | design-system | VerifyEmailScreen@7, resendVerification@10 | 1 | 4 |
| `src/design-system/ui/BrandMark.tsx` | 40 | design-system | BrandMark@9 | 1 | 0 |
| `src/design-system/ui/Button.tsx` | 77 | design-system | — | 4 | 0 |
| `src/design-system/ui/CheckboxToggle.tsx` | 118 | design-system | Checkbox@13, Toggle@73 | 1 | 0 |
| `src/design-system/ui/DataTable.tsx` | 174 | design-system | DataTable@26, toggleSort@57 | 1 | 1 |
| `src/design-system/ui/Dialog.tsx` | 139 | design-system | getFocusableElements@21, Dialog@29, onKeyDown@51 | 1 | 0 |
| `src/design-system/ui/Drawer.tsx` | 136 | design-system | Drawer@14, getFocusables@31, handleKey@41 | 1 | 0 |
| `src/design-system/ui/EmptyState.tsx` | 43 | design-system | EmptyState@13 | 3 | 1 |
| `src/design-system/ui/KpiCard.tsx` | 67 | design-system | KpiCard@19 | 1 | 0 |
| `src/design-system/ui/NotificationBanner.tsx` | 64 | design-system | NotificationBanner@36 | 1 | 0 |
| `src/design-system/ui/Pagination.tsx` | 58 | design-system | Pagination@13 | 1 | 1 |
| `src/design-system/ui/SelectField.tsx` | 80 | design-system | — | 1 | 0 |
| `src/design-system/ui/Skeleton.tsx` | 39 | design-system | Skeleton@7, TableSkeleton@14 | 2 | 0 |
| `src/design-system/ui/StatePanel.tsx` | 168 | design-system | StatePanel@32 | 1 | 3 |
| `src/design-system/ui/StatusBadge.tsx` | 64 | design-system | StatusBadge@51 | 1 | 0 |
| `src/design-system/ui/Tabs.tsx` | 134 | design-system | Tabs@18, handleKeyDown@27 | 1 | 0 |
| `src/design-system/ui/TextField.tsx` | 95 | design-system | — | 1 | 0 |
| `src/design-system/ui/Textarea.tsx` | 55 | design-system | — | 1 | 0 |
| `src/design-system/ui/Toast.tsx` | 93 | design-system | ToastProvider@19, useToast@88 | 1 | 0 |
| `src/design-system/ui/index.ts` | 54 | design-system | — | 15 | 36 |
| `src/features/auth/authService.ts` | 90 | features | signInWithOAuth@11, signUp@20, ensureProfile@39, signIn@48, resetPassword@57, updatePassword@62, signOut@68, getSession@73, getCurrentUser@79, onAuthStateChange@85 | 9 | 1 |
| `src/industries/clinic/diagnosticCatalogue.seed.ts` | 4 | industry/clinic | — | 1 | 0 |
| `src/industries/clinic/index.ts` | 55 | industry/clinic | — | 1 | 4 |
| `src/industries/clinic/route.tsx` | 768 | industry/clinic | statusBadge@41, ClinicRoute@50, h@126, handleAddPatient@155, handleAddDoctor@168, handleAddDepartment@182, handleAddSchedule@195, handleAddVisit@208, handleAddPrescription@221, StatCard@760 | 2 | 7 |
| `src/industries/clinic/service.supabase.ts` | 448 | industry/clinic | requireAuth@22, supabaseDb@29, listClinicPatientsSupabase@68, createClinicPatientSupabase@84, archiveClinicPatientSupabase@111, listPatientConsentSupabase@130, recordPatientConsentSupabase@145, listClinicDoctorsSupabase@173, createClinicDoctorSupabase@189, listClinicVisitsSupabase@218, createClinicVisitSupabase@233, listClinicPrescriptionsSupabase@266, createClinicPrescriptionSupabase@281, listClinicQueueSupabase@315, getClinicDashboardStatsSupabase@352, bookClinicAppointmentSupabase@396, rescheduleClinicAppointmentSupabase@422, cancelClinicAppointmentSupabase@436 | 3 | 3 |
| `src/industries/clinic/service.ts` | 457 | industry/clinic | requireActor@25, listClinicPatients@34, createClinicPatient@57, archiveClinicPatient@94, listPatientConsent@114, recordPatientConsent@134, listClinicDoctors@165, createClinicDoctor@185, listClinicVisits@221, createClinicVisit@242, listClinicPrescriptions@280, createClinicPrescription@301, listClinicQueue@339, getClinicDashboardStats@371, bookClinicAppointment@416, rescheduleClinicAppointment@435, cancelClinicAppointment@447 | 1 | 3 |
| `src/industries/clinic/types.ts` | 152 | industry/clinic | — | 3 | 0 |
| `src/industries/grocery/components.tsx` | 520 | industry/grocery | GroceryCatalogue@26, GroceryUnitPicker@86, GroceryAddProduct@109, handleSave@137, GroceryStockReceipt@285, addLine@305, removeLine@309, handleSubmit@314, GroceryExpiryAlerts@489 | 1 | 5 |
| `src/industries/grocery/index.ts` | 69 | industry/grocery | — | 1 | 8 |
| `src/industries/grocery/pos.components.tsx` | 686 | industry/grocery | GroceryPos@56, handleKeyDown@304 | 2 | 7 |
| `src/industries/grocery/pos.route.tsx` | 6 | industry/grocery | GroceryPosRoute@4 | 1 | 1 |
| `src/industries/grocery/pos.service.ts` | 267 | industry/grocery | requireAuth@11, lookupProductByBarcode@18, lookupProductBySku@40, searchProducts@62, getProductStock@85, postGrocerySale@115, getGroceryInvoiceSnapshot@172, generateRequestHash@193, calculateLineTotals@223 | 2 | 2 |
| `src/industries/grocery/returns.components.tsx` | 630 | industry/grocery | GroceryReturns@60 | 2 | 7 |
| `src/industries/grocery/returns.route.tsx` | 6 | industry/grocery | GroceryReturnsRoute@4 | 1 | 1 |
| `src/industries/grocery/returns.service.ts` | 413 | industry/grocery | requireAuth@10, postGrocerySaleReturn@17, recordGrocerySaleRefund@57, getSaleForReturn@97, getPurchaseOrderForReturn@120, postGroceryPurchaseReturn@186, getExpiringBatchesReport@274, getLowStockReport@295, getSalesReport@324, getCollectionsReport@356, getSupplierLedger@379, generateRequestHash@407 | 2 | 2 |
| `src/industries/grocery/route.tsx` | 216 | industry/grocery | GroceryRoute@26, handleWorkspaceChange@93, handleAddProduct@98, handleReceiveStock@135 | 1 | 5 |
| `src/industries/grocery/service.supabase.ts` | 267 | industry/grocery | requireAuth@22, newIdempotencyKey@28, resolveSupplierName@45, resolveReceipt@67, receiveGroceryStock@88, getGroceryExpiringBatches@131, createGroceryProduct@178, listGroceryProducts@224, getGroceryStock@249 | 2 | 4 |
| `src/industries/grocery/service.ts` | 261 | industry/grocery | requireActor@15, toDateString@26, groceryRequestHash@49, newIdempotencyKey@75, todayIsoDate@88, receiptInvoiceNumber@96, isUuidReference@100, resolveGrocerySupplierName@111, normalizeReceiptLines@133, receiveGroceryStock@156, getGroceryExpiringBatches@222, validateGroceryUnit@254 | 3 | 4 |
| `src/industries/grocery/types.ts` | 122 | industry/grocery | formatGroceryQty@98, isGroceryUnit@105, defaultGroceryProductOverrides@109 | 7 | 1 |
| `src/industries/healthcare/components/AppointmentsOPD.tsx` | 226 | industry/healthcare | AppointmentsOPD@25, handleBook@45, handleCheckIn@71 | 1 | 4 |
| `src/industries/healthcare/components/CommandCentre.tsx` | 114 | industry/healthcare | CommandCentre@16 | 1 | 4 |
| `src/industries/healthcare/components/DiagnosticCatalogue.tsx` | 191 | industry/healthcare | DiagnosticCatalogue@17, inCart@39, toggleCart@40, DiagnosticMarketplace@128 | 1 | 4 |
| `src/industries/healthcare/components/LaboratoryIS.tsx` | 152 | industry/healthcare | LaboratoryIS@17, handleRelease@38, handleReject@42 | 1 | 4 |
| `src/industries/healthcare/components/PatientPortal.tsx` | 182 | industry/healthcare | PatientPortal@19 | 1 | 4 |
| `src/industries/healthcare/components/PatientsEMR.tsx` | 240 | industry/healthcare | PatientsEMR@33, handleRegSubmit@68 | 1 | 4 |
| `src/industries/healthcare/components/Primitives.tsx` | 203 | industry/healthcare | DemoBanner@23, UHIDBadge@41, SectionHeader@59, ModalShell@82, StatusText@113, RestrictedScreen@127, BarcodePreview@152, QRPlaceholder@167, PrintAction@183, DownloadAction@196 | 8 | 2 |
| `src/industries/healthcare/components/RadiologyIS.tsx` | 118 | industry/healthcare | RadiologyIS@17, handleCreate@30 | 1 | 4 |
| `src/industries/healthcare/data/diagnosticCatalogue.seed.ts` | 5 | industry/healthcare | — | 1 | 1 |
| `src/industries/healthcare/index.ts` | 57 | industry/healthcare | — | 1 | 10 |
| `src/industries/healthcare/route.tsx` | 104 | industry/healthcare | HealthcareRoute@41 | 2 | 6 |
| `src/industries/healthcare/state/HCContext.tsx` | 334 | industry/healthcare | loadDemo@100, saveDemo@110, HCProvider@118, handler@166, useHC@329 | 9 | 3 |
| `src/industries/healthcare/types/healthcare.ts` | 458 | industry/healthcare | — | 9 | 0 |
| `src/industries/mobile/components.tsx` | 361 | industry/mobile | MobileCatalogue@32, MobileAddProduct@97, handleSave@129, MobileSerialStock@300, MobileWarrantyAlerts@342 | 1 | 5 |
| `src/industries/mobile/index.ts` | 27 | industry/mobile | — | 2 | 4 |
| `src/industries/mobile/labels.ts` | 130 | industry/mobile | mobileLabels@5, label@6 | 0 | 3 |
| `src/industries/mobile/repairs.ts` | 84 | industry/mobile | getMobileRepairs@67, postMobileRepair@76 | 1 | 2 |
| `src/industries/mobile/route.tsx` | 136 | industry/mobile | MobileRoute@22, handleAddProduct@62 | 1 | 8 |
| `src/industries/mobile/service.ts` | 56 | industry/mobile | MobileError@4, mobileRpc@13, scopeArgs@19, getMobileWorkspace@23, getMobileInvoice@29, postMobileCommand@33, receiveMobileStock@39, getMobileSerialStock@51 | 2 | 2 |
| `src/industries/mobile/types.ts` | 189 | industry/mobile | isMobileUnit@157, validateMobileSerial@167, validateMobileUnit@173, defaultMobileProductOverrides@182 | 6 | 0 |
| `src/industries/pharmacy/index.ts` | 48 | industry/pharmacy | — | 0 | 4 |
| `src/industries/pharmacy/route.tsx` | 254 | industry/pharmacy | PharmacyRoute@47, isRestricted@124 | 2 | 6 |
| `src/industries/pharmacy/service.supabase.ts` | 418 | industry/pharmacy | requireAuth@22, supabaseDb@29, listPharmacyMedicinesSupabase@68, createPharmacyMedicineSupabase@84, updatePharmacyMedicineSupabase@112, listPharmacyPrescriptionsSupabase@146, createPharmacyPrescriptionSupabase@161, listPharmacyDispensingEventsSupabase@199, createPharmacyDispensingEventSupabase@214, listPharmacyStockBatchesSupabase@250, createPharmacyStockBatchSupabase@266, getPharmacyDashboardStatsSupabase@298, bookPharmacyAppointmentSupabase@366, reschedulePharmacyAppointmentSupabase@392, cancelPharmacyAppointmentSupabase@406 | 2 | 3 |
| `src/industries/pharmacy/service.ts` | 456 | industry/pharmacy | requireActor@30, listPharmacyMedicines@39, createPharmacyMedicine@61, updatePharmacyMedicine@98, listPharmacyPrescriptions@142, createPharmacyPrescription@165, listPharmacyDispensingEvents@218, createPharmacyDispensingEvent@240, listPharmacyStockBatches@287, createPharmacyStockBatch@309, getPharmacyDashboardStats@350, bookPharmacyAppointment@415, reschedulePharmacyAppointment@434, cancelPharmacyAppointment@446 | 1 | 3 |
| `src/industries/pharmacy/types.ts` | 162 | industry/pharmacy | — | 3 | 0 |
| `src/industries/restaurant/components.tsx` | 425 | industry/restaurant | MenuCatalogue@25, MenuItemCard@87, ModifierSelector@141, toggleOption@144, isSelected@158, MenuCategoryPicker@211, StockReceiptForm@253, addLine@268, removeLine@275, handleSubmit@280 | 1 | 7 |
| `src/industries/restaurant/index.ts` | 29 | industry/restaurant | — | 1 | 4 |
| `src/industries/restaurant/route.tsx` | 177 | industry/restaurant | RestaurantRoute@24, handleWorkspaceChange@57, handleSelectItem@83, handleAddToOrder@87 | 2 | 10 |
| `src/industries/restaurant/service.ts` | 256 | industry/restaurant | requireActor@18, newIdempotencyKey@47, todayIsoDate@60, receiptInvoiceNumber@68, resolveSupplierName@78, getMenuItems@100, receiveRestaurantStock@161, mapMenuItemRow@233 | 3 | 4 |
| `src/industries/restaurant/types.ts` | 183 | industry/restaurant | formatMenuQty@126, isMenuUnit@133, defaultMenuItemOverrides@137, validateModifierGroup@149 | 3 | 1 |
| `src/industries/salon/components.tsx` | 558 | industry/salon | SalonServiceList@53, StaffList@108, AppointmentBook@148, handleChange@163, handleSubmit@171, AppointmentList@261, SalonApp@348, handleBook@439, formReset@461, setFormReset@462, handleReschedule@467, handleCancel@472 | 2 | 8 |
| `src/industries/salon/index.ts` | 24 | industry/salon | — | 1 | 3 |
| `src/industries/salon/route.tsx` | 66 | industry/salon | SalonRoute@16 | 1 | 7 |
| `src/industries/salon/types.ts` | 132 | industry/salon | toSalonServiceRow@52, toStaffRow@64, toAppointmentRow@73, formatSalonPrice@92, formatDuration@97, timeToMinutes@107, minutesToTime@113, validateSalonAppointmentForm@122 | 2 | 1 |
| `src/lib/dbClient.ts` | 49 | lib | createSupabaseDbClient@11, query@13, exec@39 | 1 | 2 |
| `src/lib/supabase.ts` | 24 | lib | getSupabase@6, get@15 | 12 | 1 |
| `src/main.tsx` | 12 | main.tsx | — | 0 | 1 |
| `src/modules/catalogue/errors.ts` | 42 | engine/catalogue | CatalogueError@9, catalogueError@21 | 2 | 0 |
| `src/modules/catalogue/service.ts` | 232 | engine/catalogue | requireActor@31, createProduct@39, getProduct@83, listProducts@109, updateProduct@140, deactivateProduct@207 | 0 | 3 |
| `src/modules/catalogue/types.ts` | 127 | engine/catalogue | mapProductRow@102 | 9 | 0 |
| `src/modules/catalogue/validation.ts` | 162 | engine/catalogue | validateName@13, validateGstRate@21, validatePrice@33, validateSku@45, validateBarcode@57, validateGstConsistency@69, validateCreateProduct@90, validateUpdateProduct@125 | 1 | 2 |
| `src/modules/crm/errors.ts` | 32 | engine/crm | CrmError@5, crmError@17 | 1 | 0 |
| `src/modules/crm/service.ts` | 46 | engine/crm | recordCustomerPayment@6, getCustomerStatement@33 | 1 | 0 |
| `src/modules/crm/types.ts` | 78 | engine/crm | mapCustomerRow@63 | 0 | 0 |
| `src/modules/crm/validation.ts` | 20 | engine/crm | validateName@7, validatePhone@14 | 0 | 1 |
| `src/modules/entitlements/service.ts` | 32 | engine/entitlements | getOrganizationAccessState@6, hasWorkspaceEntitlement@19 | 1 | 0 |
| `src/modules/export/route.tsx` | 228 | engine/export | ExportRoute@14, handleDownloadStockReport@41, handleDownloadSalesSummary@59 | 0 | 4 |
| `src/modules/export/service.ts` | 168 | engine/export | downloadInvoicePdf@10, padLine@37, downloadStockReportCsv@86, downloadSalesSummaryCsv@126, requireAuth@162 | 1 | 1 |
| `src/modules/files/service.ts` | 89 | engine/files | validateUploadMetadata@18, registerStorageObject@38, softDeleteStorageObject@75 | 2 | 0 |
| `src/modules/finance/service.ts` | 85 | engine/finance | recordExpense@6, voidExpense@37, openCashSession@53, closeCashSession@69 | 1 | 0 |
| `src/modules/integrations/service.ts` | 68 | engine/integrations | recordIntegrationEvent@18, verifyWebhookHmacSha256@46 | 4 | 0 |
| `src/modules/notifications/service.ts` | 65 | engine/notifications | send@24, enqueueNotification@30 | 2 | 0 |
| `src/modules/payments/cashfree-sandbox.service.ts` | 254 | engine/payments | toPaise@78, createSubscriptionOrder@86, verifySubscriptionPayment@149, handleCashfreeWebhook@192 | 1 | 3 |
| `src/modules/payments/cashfree-sandbox.test.ts` | 280 | engine/payments | genKey@23, asUser@32, queryAsUser@50 | 0 | 3 |
| `src/modules/phase0.integration.test.ts` | 780 | engine/phase0.integration.test.ts | asUser@47, asAnon@48 | 0 | 13 |
| `src/modules/platform/labels.ts` | 37 | engine/platform | platformLabels@3, label@4 | 2 | 1 |
| `src/modules/platform/service.ts` | 60 | engine/platform | PlatformDenied@35, request@37, hasPlatformAccess@44, getOverview@48, performAction@52 | 2 | 1 |
| `src/modules/purchasing/service.ts` | 129 | engine/purchasing | createPurchaseOrder@6, receivePurchaseOrder@39, postPurchaseReturn@68, recordSupplierPayment@103 | 1 | 0 |
| `src/modules/registry.ts` | 159 | engine/registry.ts | — | 1 | 0 |
| `src/modules/reports/service.ts` | 33 | engine/reports | getFinanceReconciliation@6, getCollectionsReport@20 | 1 | 0 |
| `src/modules/sale/calculation.ts` | 107 | engine/sale | validateSaleLines@48, checkStockAvailability@83 | 4 | 1 |
| `src/modules/sale/service.ts` | 231 | engine/sale | requireActor@56, postSale@60, reconcileSalePayment@97, postSaleReturn@113, recordSaleRefund@141, getInvoiceSnapshot@169, formatThermalReceipt@185, padLine@192 | 3 | 1 |
| `src/modules/salon/service.ts` | 436 | engine/salon | requireActor@35, dbError@43, mapServiceRow@74, mapStaffRow@87, mapAppointmentRow@97, listSalonServices@113, listStaff@146, listAppointments@174, bookSalonAppointment@224, rescheduleSalonAppointment@266, cancelSalonAppointment@293, calculatePackageCommission@323, redeemPackage@334, processPackageRefund@352, listCustomerPackages@365, listCustomerAppointments@386, setReminderOptIn@403, getCustomerReminders@420 | 1 | 1 |
| `src/modules/salon/types.ts` | 111 | engine/salon | salonError@95 | 2 | 0 |
| `src/modules/scheduling/service.ts` | 76 | engine/scheduling | bookAppointment@6, rescheduleAppointment@44, cancelAppointment@61 | 5 | 0 |
| `src/modules/stock/errors.ts` | 30 | engine/stock | StockError@5, stockError@17 | 4 | 0 |
| `src/modules/stock/service.ts` | 180 | engine/stock | requireActor@18, postStockReceipt@25, adjustStockQuantity@89, postStockTransfer@125, getLowStockAlerts@152, getExpiringBatches@166 | 1 | 2 |
| `src/modules/stock/types.ts` | 68 | engine/stock | — | 1 | 0 |
| `src/modules/tax/calculation.test.ts` | 145 | engine/tax | — | 0 | 6 |
| `src/modules/tax/calculation.ts` | 251 | engine/tax | divRoundHalfUp@69, toScaledBigInt@78, fromPaise@95, roundMoney@104, computeTaxLine@109, computeTaxInvoice@182 | 3 | 0 |
| `src/modules/workspace/index.ts` | 83 | engine/workspace | resolveModules@20, request@63, listWorkspaces@70, provisionWorkspace@74, getDashboard@78 | 5 | 1 |
| `src/modules/workspace/workspace.test.ts` | 208 | engine/workspace | provision@21, list@23, dashboard@25, count@202 | 0 | 2 |
| `src/shared/cache.test.ts` | 50 | shared | — | 0 | 1 |
| `src/shared/cache.ts` | 81 | shared | TTLCache@14, get@20, set@31, delete@39, clear@44, size@49, cleanup@54, createNamespacedCache@70 | 1 | 0 |
| `src/shared/cookies.test.ts` | 89 | shared | — | 0 | 1 |
| `src/shared/cookies.ts` | 85 | shared | setSecureCookie@21, getCookie@41, removeCookie@50, inspectSessionCookieSecurity@68 | 1 | 0 |
| `src/shared/debounce.test.ts` | 71 | shared | — | 0 | 1 |
| `src/shared/debounce.ts` | 62 | shared | debounce@8, invoke@20 | 1 | 0 |
| `src/shared/hash.ts` | 23 | shared | djb2Hash@11, stableRequestHash@20 | 4 | 0 |
| `src/shared/health.test.ts` | 33 | shared | — | 0 | 1 |
| `src/shared/health.ts` | 70 | shared | timedCheck@19, healthCheck@36, readinessCheck@66 | 1 | 1 |
| `src/shared/i18n/format.ts` | 40 | shared | formatINR@10, formatQty@21, formatDateTimeIST@31 | 5 | 1 |
| `src/shared/i18n/translations.ts` | 373 | shared | t@359 | 23 | 1 |
| `src/shared/idempotency.test.ts` | 51 | shared | — | 0 | 1 |
| `src/shared/idempotency.ts` | 39 | shared | createIdempotencyKey@15, isValidIdempotencyKey@26, getIdempotencyNamespace@35 | 1 | 1 |
| `src/shared/imageFormat.test.ts` | 27 | shared | — | 0 | 1 |
| `src/shared/imageFormat.ts` | 66 | shared | isWebPSupported@15, isAVIFSupported@36, bestImageFormat@58 | 1 | 0 |
| `src/shared/logger.test.ts` | 65 | shared | — | 0 | 1 |
| `src/shared/logger.ts` | 105 | shared | setLogLevel@33, log@40, debug@69, info@76, warn@83, error@90, createLogger@97 | 1 | 0 |
| `src/shared/offline-indicator.test.tsx` | 45 | shared | — | 0 | 1 |
| `src/shared/offline-indicator.tsx` | 56 | shared | OfflineIndicator@20, onOnline@31, onOffline@32 | 1 | 0 |
| `src/shared/optimistic.test.ts` | 79 | shared | — | 0 | 1 |
| `src/shared/optimistic.ts` | 92 | shared | OptimisticUI@23, run@31, rollbackAll@58, pendingCount@63, optimisticUpdate@72 | 1 | 0 |
| `src/shared/pagination.test.ts` | 62 | shared | — | 0 | 1 |
| `src/shared/pagination.ts` | 79 | shared | normalizePagination@32, paginate@49, paginationLimitOffset@71 | 2 | 0 |
| `src/shared/patterns/StatePanel.tsx` | 103 | shared | StatePanel@18 | 1 | 3 |
| `src/shared/patterns/index.ts` | 12 | shared | — | 16 | 6 |
| `src/shared/patterns/patterns.test.tsx` | 118 | shared | PosHarness@71, Counter@93 | 0 | 2 |
| `src/shared/patterns/posShortcuts.tsx` | 33 | shared | PosQuickAmounts@10 | 1 | 1 |
| `src/shared/patterns/usePosShortcuts.ts` | 30 | shared | usePosShortcuts@10, onKeyDown@13 | 1 | 0 |
| `src/shared/patterns/usePosShortcuts.tsx` | 37 | shared | usePosShortcuts@15, handleKey@21 | 0 | 0 |
| `src/shared/patterns/validation.ts` | 46 | shared | validateRequired@7, validatePositiveAmount@18, validateGstin@29, validatePhoneIN@38 | 2 | 2 |
| `src/shared/rateLimiter.test.ts` | 52 | shared | — | 0 | 1 |
| `src/shared/rateLimiter.ts` | 75 | shared | RateLimiter@25, consume@37, refill@59, createRateLimiter@72 | 1 | 0 |
| `src/shared/rbac.test.ts` | 73 | shared | — | 0 | 1 |
| `src/shared/rbac.ts` | 118 | shared | actionsFor@79, can@105, roleActions@111 | 1 | 0 |
| `src/shared/security-events.test.ts` | 69 | shared | — | 0 | 1 |
| `src/shared/security-events.ts` | 122 | shared | sanitizeDetail@85, buildSecurityEvent@102, isSecurityEvent@119 | 1 | 0 |
| `src/shared/security.test.ts` | 147 | shared | — | 0 | 1 |
| `src/shared/security.ts` | 134 | shared | sanitizeHtml@31, sanitizeRichText@56, generateCsrfToken@80, getCsrfTokenCookie@97, setCsrfTokenCookie@106, clearCsrfTokenCookie@112, csrfHeaders@118, validateCsrfToken@126 | 1 | 0 |
| `src/shared/theme.ts` | 57 | shared | flattenTokens@17, applyTheme@33 | 2 | 1 |
| `src/shared/tokens.test.ts` | 148 | shared | contrast@116, luminance@117 | 0 | 1 |
| `src/shared/tokens.ts` | 399 | shared | resolveTheme@311, isBreakpoint@392, isLocale@396 | 31 | 0 |
| `src/shared/ui/Button.tsx` | 91 | shared | — | 2 | 0 |
| `src/shared/ui/DataTable.tsx` | 118 | shared | DataTable@20 | 7 | 0 |
| `src/shared/ui/Dialog.tsx` | 108 | shared | Dialog@13, handleKey@41 | 2 | 0 |
| `src/shared/ui/Feedback.tsx` | 107 | shared | StatusBadge@33, NotificationBanner@62 | 9 | 0 |
| `src/shared/ui/Field.tsx` | 142 | shared | — | 8 | 0 |
| `src/shared/ui/LazyImage.tsx` | 42 | shared | LazyImage@21 | 2 | 0 |
| `src/shared/ui/Skeleton.tsx` | 102 | shared | SkeletonText@16, SkeletonBlock@42, SkeletonCircle@54, SkeletonList@68, SkeletonCard@87 | 2 | 0 |
| `src/shared/ui/Tabs.tsx` | 100 | shared | Tabs@17, handleKeyDown@25 | 1 | 0 |
| `src/shared/ui/Transitions.tsx` | 79 | shared | prefersReducedMotion@45, PageTransition@56 | 2 | 0 |
| `src/shared/ui/index.ts` | 35 | shared | — | 24 | 10 |
| `src/shared/ui/lazyImage.test.tsx` | 41 | shared | — | 0 | 1 |
| `src/shared/ui/skeleton.test.tsx` | 41 | shared | — | 0 | 1 |
| `src/shared/ui/transitions.test.tsx` | 31 | shared | — | 0 | 1 |
| `src/shared/ui/ui.test.tsx` | 161 | shared | DemoTabs@96 | 0 | 1 |
| `src/shared/with-timeout.test.ts` | 50 | shared | mockResponse@7 | 0 | 1 |
| `src/shared/with-timeout.ts` | 81 | shared | fetchWithTimeout@34, unbind@45 | 1 | 0 |

## SQL declarations (static; migrations may replace earlier definitions)

| SQL path | Line | Kind | Name |
|---|---:|---|---|
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 11 | FUNCTION | auth.uid |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 23 | TABLE | auth.users |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 30 | FUNCTION | public.handle_updated_at |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 41 | TABLE | public.profiles |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 49 | TRIGGER | update_profiles_updated_at |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 55 | TABLE | public.organizations |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 64 | TRIGGER | update_organizations_updated_at |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 70 | TABLE | public.organization_memberships |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 84 | TRIGGER | update_organization_memberships_updated_at |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 90 | TABLE | public.stores |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 106 | TRIGGER | update_stores_updated_at |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 112 | TABLE | public.store_assignments |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 129 | TABLE | public.platform_admins |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 140 | FUNCTION | public.is_platform_admin |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 154 | FUNCTION | public.is_active_member |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 170 | FUNCTION | public.has_org_role |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 187 | FUNCTION | public.has_store_access |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 216 | FUNCTION | public.create_organization_with_store |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 305 | POLICY | "profiles_select_own_or_admin" |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 310 | POLICY | "profiles_insert_own" |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 315 | POLICY | "profiles_update_own" |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 322 | POLICY | "organizations_select_active_member_or_platform_admin" |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 327 | POLICY | "organizations_update_owner_or_admin" |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 334 | POLICY | "memberships_select_active_member_or_platform_admin" |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 339 | POLICY | "memberships_insert_owner_or_admin" |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 344 | POLICY | "memberships_update_owner_or_admin" |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 350 | POLICY | "memberships_delete_owner" |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 356 | POLICY | "stores_select_assigned_or_admin" |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 361 | POLICY | "stores_insert_owner_or_admin" |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 366 | POLICY | "stores_update_owner_or_admin" |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 372 | POLICY | "stores_delete_owner" |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 378 | POLICY | "store_assignments_select_active_member_or_platform_admin" |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 383 | POLICY | "store_assignments_insert_owner_or_admin" |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 388 | POLICY | "store_assignments_delete_owner_or_admin" |
| `supabase/migrations/20261013000001_phase1_foundation_and_multitenancy.sql` | 394 | POLICY | "platform_admins_select_self" |
| `supabase/migrations/20261209000001_business_trials.sql` | 2 | TABLE | public.organization_subscriptions |
| `supabase/migrations/20261209000001_business_trials.sql` | 14 | TRIGGER | update_organization_subscriptions_updated_at |
| `supabase/migrations/20261209000001_business_trials.sql` | 18 | FUNCTION | public.start_organization_trial |
| `supabase/migrations/20261209000001_business_trials.sql` | 32 | TRIGGER | organizations_start_trial |
| `supabase/migrations/20261209000001_business_trials.sql` | 38 | POLICY | "organization_members_read_subscription" |
| `supabase/migrations/20261209000001_business_trials.sql` | 42 | POLICY | "platform_admin_manage_subscriptions" |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 4 | TABLE | public.organization_business_settings |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 22 | TABLE | public.products |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 51 | TABLE | public.customers |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 67 | TABLE | public.suppliers |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 82 | TABLE | public.store_inventory |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 98 | TABLE | public.stock_receipts |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 121 | TABLE | public.stock_receipt_lines |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 137 | TABLE | public.inventory_units |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 158 | TABLE | public.stock_movements |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 175 | TABLE | public.sales |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 205 | TABLE | public.sale_lines |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 224 | TABLE | public.sale_payments |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 252 | POLICY | "members_read_business_settings" |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 254 | POLICY | "owners_manage_business_settings" |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 258 | POLICY | "members_read_products" |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 260 | POLICY | "admins_manage_products" |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 262 | POLICY | "admins_update_products" |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 265 | POLICY | "owners_delete_products" |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 268 | POLICY | "members_read_customers" |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 270 | POLICY | "store_users_create_customers" |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 272 | POLICY | "store_users_update_customers" |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 275 | POLICY | "admins_delete_customers" |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 278 | POLICY | "members_read_suppliers" |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 280 | POLICY | "admins_manage_suppliers" |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 284 | POLICY | "assigned_users_read_store_inventory" |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 286 | POLICY | "assigned_users_read_stock_receipts" |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 288 | POLICY | "assigned_users_read_receipt_lines" |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 290 | POLICY | "assigned_users_read_inventory_units" |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 292 | POLICY | "assigned_users_read_stock_movements" |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 294 | POLICY | "assigned_users_read_sales" |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 296 | POLICY | "assigned_users_read_sale_lines" |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 298 | POLICY | "assigned_users_read_sale_payments" |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 319 | TRIGGER | update_business_settings_updated_at |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 321 | TRIGGER | update_products_updated_at |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 323 | TRIGGER | update_customers_updated_at |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 325 | TRIGGER | update_suppliers_updated_at |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 329 | FUNCTION | public.prevent_stock_movement_mutation |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 335 | TRIGGER | stock_movements_are_immutable |
| `supabase/migrations/20261210000002_business_records_and_inventory.sql` | 340 | FUNCTION | public.create_product |
| `supabase/migrations/20261211000001_saas_plan_catalog.sql` | 3 | TABLE | public.subscription_plans |
| `supabase/migrations/20261211000001_saas_plan_catalog.sql` | 14 | TABLE | public.subscription_plan_versions |
| `supabase/migrations/20261211000001_saas_plan_catalog.sql` | 50 | TABLE | public.subscription_admin_audit |
| `supabase/migrations/20261211000001_saas_plan_catalog.sql` | 65 | POLICY | "public_read_active_subscription_plans" |
| `supabase/migrations/20261211000001_saas_plan_catalog.sql` | 67 | POLICY | "public_read_active_subscription_plan_versions" |
| `supabase/migrations/20261211000001_saas_plan_catalog.sql` | 75 | POLICY | "platform_admin_read_subscription_audit" |
| `supabase/migrations/20261211000001_saas_plan_catalog.sql` | 83 | FUNCTION | public.publish_subscription_plan |
| `supabase/migrations/20261211000001_saas_plan_catalog.sql` | 242 | FUNCTION | public.protect_subscription_plan_history |
| `supabase/migrations/20261211000001_saas_plan_catalog.sql` | 251 | TRIGGER | subscription_plan_versions_immutable |
| `supabase/migrations/20261211000001_saas_plan_catalog.sql` | 254 | TRIGGER | subscription_admin_audit_immutable |
| `supabase/migrations/20261223000001_shared_transaction_audit_infrastructure.sql` | 13 | TABLE | public.stock_movements |
| `supabase/migrations/20261223000001_shared_transaction_audit_infrastructure.sql` | 44 | POLICY | stock_movements_select_member |
| `supabase/migrations/20261223000001_shared_transaction_audit_infrastructure.sql` | 52 | TRIGGER | update_stock_movements_updated_at |
| `supabase/migrations/20261223000001_shared_transaction_audit_infrastructure.sql` | 61 | TABLE | public.audit_events |
| `supabase/migrations/20261223000001_shared_transaction_audit_infrastructure.sql` | 82 | POLICY | audit_events_select_member |
| `supabase/migrations/20261223000001_shared_transaction_audit_infrastructure.sql` | 92 | TRIGGER | update_audit_events_updated_at |
| `supabase/migrations/20261223000001_shared_transaction_audit_infrastructure.sql` | 100 | FUNCTION | public.with_advisory_lock |
| `supabase/migrations/20261223000001_shared_transaction_audit_infrastructure.sql` | 138 | FUNCTION | public.record_audit_event |
| `supabase/migrations/20261224000001_stock_ledger_and_movements_rpcs.sql` | 24 | FUNCTION | public.post_stock_receipt |
| `supabase/migrations/20261224000001_stock_ledger_and_movements_rpcs.sql` | 158 | FUNCTION | public.post_stock_adjustment |
| `supabase/migrations/20261224000001_stock_ledger_and_movements_rpcs.sql` | 258 | FUNCTION | public.post_stock_transfer |
| `supabase/migrations/20261224000002_inventory_policies_and_reconciliation.sql` | 49 | FUNCTION | public.create_inventory_unit |
| `supabase/migrations/20261224000002_inventory_policies_and_reconciliation.sql` | 122 | FUNCTION | public.reserve_inventory_units |
| `supabase/migrations/20261224000002_inventory_policies_and_reconciliation.sql` | 209 | FUNCTION | public.release_inventory_units |
| `supabase/migrations/20261224000002_inventory_policies_and_reconciliation.sql` | 270 | FUNCTION | public.get_expiring_stock |
| `supabase/migrations/20261224000002_inventory_policies_and_reconciliation.sql` | 310 | FUNCTION | public.get_reorder_alerts |
| `supabase/migrations/20261225000001_invoice_tax_engine.sql` | 15 | TABLE | public.sale_invoices |
| `supabase/migrations/20261225000001_invoice_tax_engine.sql` | 50 | FUNCTION | public.calculate_line_tax |
| `supabase/migrations/20261225000001_invoice_tax_engine.sql` | 135 | FUNCTION | public.next_invoice_number |
| `supabase/migrations/20261225000001_invoice_tax_engine.sql` | 222 | POLICY | "members_read_sale_invoices" |
| `supabase/migrations/20261225000001_invoice_tax_engine.sql` | 233 | POLICY | "members_create_sales" |
| `supabase/migrations/20261225000001_invoice_tax_engine.sql` | 238 | TRIGGER | update_sale_invoices_updated_at |
| `supabase/migrations/20261226000001_cart_and_sale_contract.sql` | 24 | FUNCTION | public.post_sale |
| `supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql` | 75 | TABLE | public.customer_ledger_entries |
| `supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql` | 107 | FUNCTION | public.prevent_customer_ledger_mutation |
| `supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql` | 115 | TRIGGER | customer_ledger_entries_immutable |
| `supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql` | 137 | POLICY | "owners_admins_read_customers" |
| `supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql` | 141 | POLICY | "owners_admins_insert_customers" |
| `supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql` | 145 | POLICY | "owners_admins_update_customers" |
| `supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql` | 152 | POLICY | "staff_read_assigned_branch_customers" |
| `supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql` | 159 | POLICY | "staff_insert_assigned_branch_customers" |
| `supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql` | 167 | POLICY | "staff_update_assigned_branch_customers" |
| `supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql` | 183 | POLICY | "owners_admins_read_customer_ledger" |
| `supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql` | 187 | POLICY | "staff_read_assigned_branch_customer_ledger" |
| `supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql` | 202 | FUNCTION | public.upsert_customer |
| `supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql` | 332 | FUNCTION | public.archive_customer |
| `supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql` | 401 | FUNCTION | public.post_customer_ledger_entry |
| `supabase/migrations/20261226000002_crm_customer_ledger_primitives.sql` | 542 | FUNCTION | public.get_customer_balance |
| `supabase/migrations/20261226000003_file_document_engine.sql` | 36 | TABLE | public.file_objects |
| `supabase/migrations/20261226000003_file_document_engine.sql` | 93 | TRIGGER | update_file_objects_updated_at |
| `supabase/migrations/20261226000003_file_document_engine.sql` | 101 | POLICY | file_objects_select_admin_owner |
| `supabase/migrations/20261226000003_file_document_engine.sql` | 110 | POLICY | file_objects_select_staff_assigned_store |
| `supabase/migrations/20261226000003_file_document_engine.sql` | 130 | FUNCTION | public.register_file_object |
| `supabase/migrations/20261226000003_file_document_engine.sql` | 262 | FUNCTION | public.archive_file_object |
| `supabase/migrations/20261226000003_file_document_engine.sql` | 350 | POLICY | business_files_select |
| `supabase/migrations/20261226000003_file_document_engine.sql` | 372 | POLICY | business_files_insert |
| `supabase/migrations/20261226000004_tender_payment_allocation_contract.sql` | 37 | TABLE | public.payment_tenders |
| `supabase/migrations/20261226000004_tender_payment_allocation_contract.sql` | 76 | TABLE | public.payment_allocations |
| `supabase/migrations/20261226000004_tender_payment_allocation_contract.sql` | 111 | FUNCTION | public.enforce_payment_allocation_integrity |
| `supabase/migrations/20261226000004_tender_payment_allocation_contract.sql` | 163 | TRIGGER | payment_allocations_integrity |
| `supabase/migrations/20261226000004_tender_payment_allocation_contract.sql` | 172 | TABLE | public.payment_allocation_requests |
| `supabase/migrations/20261226000004_tender_payment_allocation_contract.sql` | 195 | POLICY | "owners_admins_read_payment_tenders" |
| `supabase/migrations/20261226000004_tender_payment_allocation_contract.sql` | 198 | POLICY | "staff_read_assigned_payment_tenders" |
| `supabase/migrations/20261226000004_tender_payment_allocation_contract.sql` | 204 | POLICY | "owners_admins_read_payment_allocations" |
| `supabase/migrations/20261226000004_tender_payment_allocation_contract.sql` | 207 | POLICY | "staff_read_assigned_payment_allocations" |
| `supabase/migrations/20261226000004_tender_payment_allocation_contract.sql` | 213 | POLICY | "owners_admins_read_payment_requests" |
| `supabase/migrations/20261226000004_tender_payment_allocation_contract.sql` | 216 | POLICY | "staff_read_assigned_payment_requests" |
| `supabase/migrations/20261226000004_tender_payment_allocation_contract.sql` | 232 | FUNCTION | public.get_sale_payment_summary |
| `supabase/migrations/20261226000004_tender_payment_allocation_contract.sql` | 300 | FUNCTION | public.record_sale_tenders |
| `supabase/migrations/20261226000005_supplier_purchasing_engine.sql` | 39 | TABLE | public.supplier_ledger_entries |
| `supabase/migrations/20261226000005_supplier_purchasing_engine.sql` | 69 | FUNCTION | public.prevent_supplier_ledger_mutation |
| `supabase/migrations/20261226000005_supplier_purchasing_engine.sql` | 77 | TRIGGER | supplier_ledger_entries_immutable |
| `supabase/migrations/20261226000005_supplier_purchasing_engine.sql` | 86 | TABLE | public.purchase_returns |
| `supabase/migrations/20261226000005_supplier_purchasing_engine.sql` | 118 | TABLE | public.purchase_return_lines |
| `supabase/migrations/20261226000007_notifications_communication.sql` | 12 | TABLE | public.notification_templates |
| `supabase/migrations/20261226000007_notifications_communication.sql` | 38 | TRIGGER | update_notification_templates_updated_at |
| `supabase/migrations/20261226000007_notifications_communication.sql` | 45 | POLICY | notification_templates_select_admin_owner |
| `supabase/migrations/20261226000007_notifications_communication.sql` | 49 | POLICY | notification_templates_select_staff_assigned_store |
| `supabase/migrations/20261226000007_notifications_communication.sql` | 57 | POLICY | notification_templates_insert_admin_owner |
| `supabase/migrations/20261226000007_notifications_communication.sql` | 61 | POLICY | notification_templates_update_admin_owner |
| `supabase/migrations/20261226000007_notifications_communication.sql` | 75 | TABLE | public.notification_consents |
| `supabase/migrations/20261226000007_notifications_communication.sql` | 99 | TRIGGER | update_notification_consents_updated_at |
| `supabase/migrations/20261226000007_notifications_communication.sql` | 106 | POLICY | notification_consents_select_admin_owner |
| `supabase/migrations/20261226000007_notifications_communication.sql` | 110 | POLICY | notification_consents_select_staff_assigned_store |
| `supabase/migrations/20261226000007_notifications_communication.sql` | 125 | TABLE | public.notification_outbox |
| `supabase/migrations/20261226000007_notifications_communication.sql` | 169 | TRIGGER | update_notification_outbox_updated_at |
| `supabase/migrations/20261226000007_notifications_communication.sql` | 176 | POLICY | notification_outbox_select_admin_owner |
| `supabase/migrations/20261226000007_notifications_communication.sql` | 180 | POLICY | notification_outbox_select_staff_assigned_store |
| `supabase/migrations/20261226000007_notifications_communication.sql` | 196 | FUNCTION | public.can_manage_notification_scope |
| `supabase/migrations/20261226000007_notifications_communication.sql` | 222 | FUNCTION | public.record_notification_consent |
| `supabase/migrations/20261226000007_notifications_communication.sql` | 305 | FUNCTION | public.enqueue_notification_outbox |
| `supabase/migrations/20261226000007_notifications_communication.sql` | 455 | FUNCTION | public.mark_notification_sent |
| `supabase/migrations/20261226000007_notifications_communication.sql` | 535 | FUNCTION | public.mark_notification_failed |
| `supabase/migrations/20261226000007_notifications_communication.sql` | 633 | FUNCTION | public.cancel_notification_outbox |
| `supabase/migrations/20261226000007_notifications_communication.sql` | 700 | FUNCTION | public.mark_notification_sent |
| `supabase/migrations/20261227000001_secure_audit.sql` | 7 | FUNCTION | public.prevent_audit_event_mutation |
| `supabase/migrations/20261227000001_secure_audit.sql` | 19 | TRIGGER | audit_events_are_immutable |
| `supabase/migrations/20261227000001_secure_audit.sql` | 31 | FUNCTION | public.append_audit_event |
| `supabase/migrations/20261227000002_entitlements_and_tax_settings.sql` | 33 | FUNCTION | public.get_organization_access_state |
| `supabase/migrations/20261227000002_entitlements_and_tax_settings.sql` | 105 | FUNCTION | public.has_workspace_entitlement |
| `supabase/migrations/20261227000002_entitlements_and_tax_settings.sql` | 161 | FUNCTION | public.require_workspace_access |
| `supabase/migrations/20261227000002_entitlements_and_tax_settings.sql` | 193 | FUNCTION | public.get_workspace_access |
| `supabase/migrations/20261227000002_entitlements_and_tax_settings.sql` | 223 | TABLE | public.measurement_units |
| `supabase/migrations/20261227000002_entitlements_and_tax_settings.sql` | 247 | POLICY | measurement_units_public_read |
| `supabase/migrations/20261227000002_entitlements_and_tax_settings.sql` | 265 | FUNCTION | public.set_business_settings |
| `supabase/migrations/20261227000002_entitlements_and_tax_settings.sql` | 354 | TABLE | public.document_sequences |
| `supabase/migrations/20261227000002_entitlements_and_tax_settings.sql` | 366 | POLICY | document_sequences_admin_read |
| `supabase/migrations/20261227000002_entitlements_and_tax_settings.sql` | 373 | FUNCTION | public.current_fiscal_year |
| `supabase/migrations/20261227000002_entitlements_and_tax_settings.sql` | 388 | FUNCTION | public.next_document_number |
| `supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql` | 19 | POLICY | stock_movements_select_authorized |
| `supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql` | 26 | FUNCTION | public.inventory_manager |
| `supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql` | 38 | FUNCTION | public.stock_amount |
| `supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql` | 51 | FUNCTION | public.stock_request_hash |
| `supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql` | 64 | FUNCTION | public.add_stock_at_cost |
| `supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql` | 98 | TABLE | public.inventory_batches |
| `supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql` | 120 | POLICY | inventory_batches_branch_read |
| `supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql` | 125 | TRIGGER | update_inventory_batches_updated_at |
| `supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql` | 130 | FUNCTION | public.post_stock_receipt |
| `supabase/migrations/20261227000003_stock_ledger_posting_rpc.sql` | 259 | FUNCTION | public.post_stock_receipt |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 22 | FUNCTION | public.consume_stock_batches |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 63 | TABLE | public.inventory_adjustments |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 81 | POLICY | inventory_adjustments_branch_read |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 86 | FUNCTION | public.adjust_stock_quantity |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 178 | FUNCTION | public.post_stock_adjustment |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 193 | TABLE | public.stock_transfers |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 210 | TABLE | public.stock_transfer_lines |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 223 | POLICY | stock_transfers_read |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 231 | POLICY | stock_transfer_lines_read |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 241 | FUNCTION | public.post_stock_transfer |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 328 | FUNCTION | public.post_stock_transfer |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 357 | TABLE | public.purchase_orders |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 378 | TABLE | public.purchase_order_lines |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 393 | TABLE | public.supplier_ledger_entries |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 414 | FUNCTION | public.prevent_supplier_ledger_mutation |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 420 | TRIGGER | supplier_ledger_immutable |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 424 | TABLE | public.purchase_returns |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 443 | TABLE | public.purchase_return_lines |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 464 | POLICY | purchase_orders_read |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 466 | POLICY | purchase_order_lines_read |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 468 | POLICY | supplier_ledger_read |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 470 | POLICY | purchase_returns_read |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 472 | POLICY | purchase_return_lines_read |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 484 | FUNCTION | public.create_purchase_order |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 573 | FUNCTION | public.receive_purchase_order |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 654 | FUNCTION | public.post_purchase_return |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 767 | FUNCTION | public.record_supplier_payment |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 813 | FUNCTION | public.get_low_stock_alerts |
| `supabase/migrations/20261227000004_inventory_stock_and_purchasing.sql` | 845 | FUNCTION | public.get_expiring_batches |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 12 | TRIGGER | immutable_posted_invoices |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 26 | FUNCTION | public.next_invoice_number |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 92 | TABLE | public.sale_batch_allocations |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 105 | POLICY | sale_batches_read |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 109 | TABLE | public.sale_drafts |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 124 | POLICY | sale_drafts_branch_read |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 126 | POLICY | sale_drafts_branch_write |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 129 | POLICY | sale_drafts_branch_update |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 136 | TRIGGER | update_sale_drafts_updated_at |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 141 | FUNCTION | public.guard_customer_limits |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 164 | TRIGGER | guard_customer_limits |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 168 | TABLE | public.sale_returns |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 189 | TABLE | public.sale_return_lines |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 209 | TABLE | public.sale_refunds |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 237 | FUNCTION | public.prevent_sale_refund_mutation |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 243 | TRIGGER | sale_refunds_immutable |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 251 | POLICY | sale_returns_read |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 253 | POLICY | sale_return_lines_read |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 255 | POLICY | sale_refunds_read |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 264 | FUNCTION | public.post_sale_core |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 772 | FUNCTION | public.post_sale |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 782 | FUNCTION | public.post_sale |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 797 | FUNCTION | public.reconcile_sale_payment |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 848 | FUNCTION | public.post_sale_return |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 1061 | FUNCTION | public.record_refund_allocation |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 1209 | TABLE | public.sale_refund_requests |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 1224 | POLICY | refund_requests_read |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 1226 | TRIGGER | refund_requests_immutable |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 1232 | FUNCTION | public.record_sale_refund |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 1242 | FUNCTION | public.refund_sale_return |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 1312 | FUNCTION | public.record_customer_payment |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 1338 | FUNCTION | public.get_invoice_snapshot |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 1383 | FUNCTION | public.get_customer_balance |
| `supabase/migrations/20261227000005_sales_payments_returns_and_crm.sql` | 1396 | FUNCTION | public.get_customer_statement |
| `supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql` | 10 | TABLE | public.expenses |
| `supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql` | 30 | TABLE | public.cash_sessions |
| `supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql` | 51 | POLICY | expenses_read |
| `supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql` | 53 | POLICY | cash_sessions_read |
| `supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql` | 58 | FUNCTION | public.record_expense |
| `supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql` | 115 | FUNCTION | public.void_expense |
| `supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql` | 162 | FUNCTION | public.open_cash_session |
| `supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql` | 199 | FUNCTION | public.close_cash_session |
| `supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql` | 289 | TABLE | public.service_resources |
| `supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql` | 301 | TABLE | public.appointments |
| `supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql` | 329 | POLICY | service_resources_read |
| `supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql` | 331 | POLICY | service_resources_manage |
| `supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql` | 334 | POLICY | appointments_read |
| `supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql` | 340 | FUNCTION | public.book_appointment |
| `supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql` | 406 | FUNCTION | public.reschedule_appointment |
| `supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql` | 465 | FUNCTION | public.cancel_appointment |
| `supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql` | 507 | FUNCTION | public.guard_file_registration |
| `supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql` | 519 | TRIGGER | file_registration_guard |
| `supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql` | 524 | TABLE | public.integration_adapters |
| `supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql` | 536 | TABLE | public.integration_events |
| `supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql` | 554 | POLICY | integration_adapters_read |
| `supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql` | 556 | POLICY | integration_events_read |
| `supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql` | 561 | FUNCTION | public.record_integration_event |
| `supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql` | 619 | FUNCTION | public.get_finance_reconciliation |
| `supabase/migrations/20261227000006_finance_scheduling_outbox_files_integrations_reports.sql` | 715 | FUNCTION | public.get_collections_report |
| `supabase/migrations/20261228000001_platform_admin.sql` | 2 | TABLE | public.platform_workspace_controls |
| `supabase/migrations/20261228000001_platform_admin.sql` | 9 | TABLE | public.platform_action_audit |
| `supabase/migrations/20261228000001_platform_admin.sql` | 19 | TRIGGER | immutable_platform_audit |
| `supabase/migrations/20261228000001_platform_admin.sql` | 116 | FUNCTION | public.workspace_enabled |
| `supabase/migrations/20261228000001_platform_admin.sql` | 122 | FUNCTION | public.is_active_member |
| `supabase/migrations/20261228000001_platform_admin.sql` | 136 | FUNCTION | public.has_org_role |
| `supabase/migrations/20261228000001_platform_admin.sql` | 151 | FUNCTION | public.has_store_access |
| `supabase/migrations/20261228000001_platform_admin.sql` | 175 | FUNCTION | public.archive_file_object |
| `supabase/migrations/20261228000001_platform_admin.sql` | 252 | FUNCTION | public.subscription_effective_status |
| `supabase/migrations/20261228000001_platform_admin.sql` | 262 | FUNCTION | public.platform_plan_features |
| `supabase/migrations/20261228000001_platform_admin.sql` | 273 | FUNCTION | public.get_organization_access_state |
| `supabase/migrations/20261228000001_platform_admin.sql` | 301 | FUNCTION | public.has_workspace_entitlement |
| `supabase/migrations/20261228000001_platform_admin.sql` | 316 | FUNCTION | public.guard_inventory_module |
| `supabase/migrations/20261228000001_platform_admin.sql` | 330 | TRIGGER | guard_inventory_module |
| `supabase/migrations/20261228000001_platform_admin.sql` | 332 | TRIGGER | guard_inventory_module |
| `supabase/migrations/20261228000001_platform_admin.sql` | 337 | TRIGGER | guard_inventory_module |
| `supabase/migrations/20261228000001_platform_admin.sql` | 339 | TRIGGER | guard_inventory_module |
| `supabase/migrations/20261228000001_platform_admin.sql` | 344 | FUNCTION | public.platform_controllable_features |
| `supabase/migrations/20261228000001_platform_admin.sql` | 353 | FUNCTION | public.platform_overview |
| `supabase/migrations/20261228000001_platform_admin.sql` | 390 | FUNCTION | public.platform_action |
| `supabase/migrations/20261229000001_workspace_dashboard.sql` | 2 | TABLE | public.workspace_configuration |
| `supabase/migrations/20261229000001_workspace_dashboard.sql` | 15 | FUNCTION | public.provision_workspace |
| `supabase/migrations/20261229000001_workspace_dashboard.sql` | 64 | FUNCTION | public.workspace_modules |
| `supabase/migrations/20261229000001_workspace_dashboard.sql` | 84 | FUNCTION | public.list_workspaces |
| `supabase/migrations/20261229000001_workspace_dashboard.sql` | 102 | FUNCTION | public.workspace_dashboard |
| `supabase/migrations/20261229000002_mobile_devices.sql` | 1 | TABLE | public.mobile_products |
| `supabase/migrations/20261229000002_mobile_devices.sql` | 11 | TABLE | public.mobile_warranties |
| `supabase/migrations/20261229000002_mobile_devices.sql` | 22 | TRIGGER | mobile_warranty_immutable |
| `supabase/migrations/20261229000002_mobile_devices.sql` | 25 | TABLE | public.mobile_requests |
| `supabase/migrations/20261229000002_mobile_devices.sql` | 40 | FUNCTION | public.require_mobile_access |
| `supabase/migrations/20261229000002_mobile_devices.sql` | 53 | FUNCTION | public.guard_mobile_tracking |
| `supabase/migrations/20261229000002_mobile_devices.sql` | 62 | TRIGGER | mobile_product_identity |
| `supabase/migrations/20261229000002_mobile_devices.sql` | 65 | FUNCTION | public.check_mobile_unit |
| `supabase/migrations/20261229000002_mobile_devices.sql` | 86 | TRIGGER | mobile_unit_identity |
| `supabase/migrations/20261229000002_mobile_devices.sql` | 89 | FUNCTION | public.check_mobile_stock |
| `supabase/migrations/20261229000002_mobile_devices.sql` | 109 | FUNCTION | public.snapshot_mobile_warranty |
| `supabase/migrations/20261229000002_mobile_devices.sql` | 124 | TRIGGER | mobile_warranty_at_sale |
| `supabase/migrations/20261229000002_mobile_devices.sql` | 127 | FUNCTION | public.mobile_return_disposition |
| `supabase/migrations/20261229000002_mobile_devices.sql` | 144 | TRIGGER | mobile_return_status |
| `supabase/migrations/20261229000002_mobile_devices.sql` | 149 | FUNCTION | public.mobile_receive |
| `supabase/migrations/20261229000002_mobile_devices.sql` | 205 | FUNCTION | public.mobile_checkout |
| `supabase/migrations/20261229000002_mobile_devices.sql` | 253 | FUNCTION | public.post_mobile_command |
| `supabase/migrations/20261229000003_mobile_repairs.sql` | 1 | TABLE | public.mobile_repair_jobs |
| `supabase/migrations/20261229000003_mobile_repairs.sql` | 30 | TABLE | public.mobile_repair_events |
| `supabase/migrations/20261229000003_mobile_repairs.sql` | 58 | TRIGGER | mobile_repair_events_immutable |
| `supabase/migrations/20261229000003_mobile_repairs.sql` | 61 | FUNCTION | public.guard_mobile_repair_return |
| `supabase/migrations/20261229000003_mobile_repairs.sql` | 76 | TRIGGER | mobile_repair_return |
| `supabase/migrations/20261229000003_mobile_repairs.sql` | 79 | FUNCTION | public.mobile_repair_technicians |
| `supabase/migrations/20261229000003_mobile_repairs.sql` | 97 | FUNCTION | public.post_mobile_repair |
| `supabase/migrations/20261229000003_mobile_repairs.sql` | 252 | FUNCTION | public.get_mobile_repairs |
| `supabase/migrations/20261229000004_restaurant_menu_schema.sql` | 11 | TABLE | public.menu_categories |
| `supabase/migrations/20261229000004_restaurant_menu_schema.sql` | 51 | TABLE | public.modifier_groups |
| `supabase/migrations/20261229000004_restaurant_menu_schema.sql` | 69 | TABLE | public.recipe_units |
| `supabase/migrations/20261229000004_restaurant_menu_schema.sql` | 93 | POLICY | "members_read_menu_categories" |
| `supabase/migrations/20261229000004_restaurant_menu_schema.sql` | 96 | POLICY | "admins_manage_menu_categories" |
| `supabase/migrations/20261229000004_restaurant_menu_schema.sql` | 101 | POLICY | "members_read_modifier_groups" |
| `supabase/migrations/20261229000004_restaurant_menu_schema.sql` | 104 | POLICY | "admins_manage_modifier_groups" |
| `supabase/migrations/20261229000004_restaurant_menu_schema.sql` | 109 | POLICY | "members_read_recipe_units" |
| `supabase/migrations/20261229000004_restaurant_menu_schema.sql` | 112 | POLICY | "admins_manage_recipe_units" |
| `supabase/migrations/20261229000004_restaurant_menu_schema.sql` | 122 | TRIGGER | update_menu_categories_updated_at |
| `supabase/migrations/20261229000004_restaurant_menu_schema.sql` | 124 | TRIGGER | update_modifier_groups_updated_at |
| `supabase/migrations/20261229000004_restaurant_menu_schema.sql` | 126 | TRIGGER | update_recipe_units_updated_at |
| `supabase/migrations/20261229000005_clinic_patients_doctors.sql` | 16 | TABLE | public.clinic_patients |
| `supabase/migrations/20261229000005_clinic_patients_doctors.sql` | 41 | TABLE | public.clinic_patient_consent |
| `supabase/migrations/20261229000005_clinic_patients_doctors.sql` | 59 | TABLE | public.clinic_doctors |
| `supabase/migrations/20261229000005_clinic_patients_doctors.sql` | 81 | TABLE | public.clinic_staff |
| `supabase/migrations/20261229000005_clinic_patients_doctors.sql` | 103 | POLICY | "clinic_members_read_patients" |
| `supabase/migrations/20261229000005_clinic_patients_doctors.sql` | 106 | POLICY | "clinic_manage_patients" |
| `supabase/migrations/20261229000005_clinic_patients_doctors.sql` | 114 | POLICY | "clinic_members_read_consent" |
| `supabase/migrations/20261229000005_clinic_patients_doctors.sql` | 117 | POLICY | "clinic_manage_consent" |
| `supabase/migrations/20261229000005_clinic_patients_doctors.sql` | 125 | POLICY | "clinic_members_read_doctors" |
| `supabase/migrations/20261229000005_clinic_patients_doctors.sql` | 128 | POLICY | "clinic_manage_doctors" |
| `supabase/migrations/20261229000005_clinic_patients_doctors.sql` | 136 | POLICY | "clinic_members_read_staff" |
| `supabase/migrations/20261229000005_clinic_patients_doctors.sql` | 139 | POLICY | "clinic_manage_staff" |
| `supabase/migrations/20261229000005_clinic_patients_doctors.sql` | 151 | TRIGGER | update_clinic_patients_updated_at |
| `supabase/migrations/20261229000005_clinic_patients_doctors.sql` | 153 | TRIGGER | update_clinic_doctors_updated_at |
| `supabase/migrations/20261229000005_clinic_patients_doctors.sql` | 155 | TRIGGER | update_clinic_staff_updated_at |
| `supabase/migrations/20261229000006_clinic_visits_prescriptions.sql` | 11 | TABLE | public.clinic_visits |
| `supabase/migrations/20261229000006_clinic_visits_prescriptions.sql` | 39 | TABLE | public.clinic_prescriptions |
| `supabase/migrations/20261229000006_clinic_visits_prescriptions.sql` | 67 | POLICY | "clinic_members_read_visits" |
| `supabase/migrations/20261229000006_clinic_visits_prescriptions.sql` | 70 | POLICY | "clinic_manage_visits" |
| `supabase/migrations/20261229000006_clinic_visits_prescriptions.sql` | 78 | POLICY | "clinic_members_read_prescriptions" |
| `supabase/migrations/20261229000006_clinic_visits_prescriptions.sql` | 81 | POLICY | "clinic_manage_prescriptions" |
| `supabase/migrations/20261229000006_clinic_visits_prescriptions.sql` | 93 | TRIGGER | update_clinic_visits_updated_at |
| `supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql` | 21 | TABLE | public.pharmacy_medicines |
| `supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql` | 45 | TABLE | public.pharmacy_prescriptions |
| `supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql` | 69 | TABLE | public.pharmacy_dispensing_events |
| `supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql` | 91 | TABLE | public.pharmacy_stock_batches |
| `supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql` | 120 | POLICY | "pharmacy_members_read_medicines" |
| `supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql` | 123 | POLICY | "pharmacy_manage_medicines" |
| `supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql` | 131 | POLICY | "pharmacy_members_read_prescriptions" |
| `supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql` | 134 | POLICY | "pharmacy_manage_prescriptions" |
| `supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql` | 143 | POLICY | "pharmacy_members_read_dispensing" |
| `supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql` | 146 | POLICY | "pharmacy_manage_dispensing" |
| `supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql` | 154 | POLICY | "pharmacy_members_read_stock_batches" |
| `supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql` | 157 | POLICY | "pharmacy_manage_stock_batches" |
| `supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql` | 171 | TRIGGER | update_pharmacy_medicines_updated_at |
| `supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql` | 173 | TRIGGER | update_pharmacy_prescriptions_updated_at |
| `supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql` | 175 | TRIGGER | update_pharmacy_stock_batches_updated_at |
| `supabase/migrations/20261230000001_pharmacy_medicines_prescriptions.sql` | 179 | FUNCTION | public.reject_pharmacy_dispensing_mutation |
| `supabase/migrations/20261230000002_mobile_workspace_invoice.sql` | 9 | FUNCTION | public.get_mobile_workspace |
| `supabase/migrations/20261230000002_mobile_workspace_invoice.sql` | 164 | FUNCTION | public.get_mobile_invoice |
| `supabase/migrations/20261230000003_workspace_pharmacy_industry.sql` | 21 | FUNCTION | public.provision_workspace |
| `supabase/migrations/20261231000002_subscription_checkout_payment.sql` | 18 | TABLE | public.subscription_checkout_orders |
| `supabase/migrations/20261231000002_subscription_checkout_payment.sql` | 38 | POLICY | subscription_checkout_orders_org_read |
| `supabase/migrations/20261231000002_subscription_checkout_payment.sql` | 47 | TABLE | public.subscription_payment_events |
| `supabase/migrations/20261231000002_subscription_checkout_payment.sql` | 62 | POLICY | subscription_payment_events_org_read |
| `supabase/migrations/20261231000002_subscription_checkout_payment.sql` | 73 | FUNCTION | public.create_subscription_checkout_order |
| `supabase/migrations/20261231000002_subscription_checkout_payment.sql` | 162 | FUNCTION | public.record_subscription_payment_event |
| `supabase/tests/bootstrap.sql` | 12 | TABLE | storage.buckets |
| `supabase/tests/bootstrap.sql` | 19 | TABLE | storage.objects |
| `supabase/tests/bootstrap.sql` | 29 | FUNCTION | storage.foldername |

## Unresolved relative module imports

- `src/app/App.tsx:17` → `../design-system/screens/EmailVerifiedScreen`
- `src/industries/healthcare/state/HCContext.tsx:25` → `./healthcare`

## Same-name exported declaration candidates (not automatic duplicates)

- DataTable: `src/design-system/ui/DataTable.tsx`, `src/shared/ui/DataTable.tsx`
- Dialog: `src/design-system/ui/Dialog.tsx`, `src/shared/ui/Dialog.tsx`
- NotificationBanner: `src/design-system/ui/NotificationBanner.tsx`, `src/shared/ui/Feedback.tsx`
- StatePanel: `src/design-system/ui/StatePanel.tsx`, `src/shared/patterns/StatePanel.tsx`
- StatusBadge: `src/design-system/ui/StatusBadge.tsx`, `src/shared/ui/Feedback.tsx`
- Tabs: `src/design-system/ui/Tabs.tsx`, `src/shared/ui/Tabs.tsx`
- getCollectionsReport: `src/industries/grocery/returns.service.ts`, `src/modules/reports/service.ts`
- receiveGroceryStock: `src/industries/grocery/service.supabase.ts`, `src/industries/grocery/service.ts`
- getGroceryExpiringBatches: `src/industries/grocery/service.supabase.ts`, `src/industries/grocery/service.ts`
- validateName: `src/modules/catalogue/validation.ts`, `src/modules/crm/validation.ts`
- usePosShortcuts: `src/shared/patterns/usePosShortcuts.ts`, `src/shared/patterns/usePosShortcuts.tsx`
