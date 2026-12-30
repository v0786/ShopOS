# ShopOS Component Catalogue

**Canonical UI directory:** `src/design-system/ui/`  
**Barrel export:** `src/design-system/ui/index.ts`  
**Design tokens:** `src/shared/tokens.ts` (`--udbhav-*` CSS variables)  
**Rule:** Before creating any new component, search this catalogue. Reuse existing components; extend props without breaking existing consumers. Do not create separate buttons/tables/dialogs/inputs for every industry.

---

## Buttons

### Button
- **Path:** `src/design-system/ui/Button.tsx`
- **Export:** `Button` (React.forwardRef)
- **Props:** `ButtonProps` (variant: 'primary'|'outline'|'ghost'|'destructive', size: 'sm'|'md'|'lg', fullWidth: boolean, leftIcon, disabled, onClick, className, type, children)
- **Consumers:** All industry adapters, auth screens, app shell
- **Industry compatibility:** Shared (all industries)
- **Dependencies:** lucide-react, design tokens
- **Accessibility:** Native button element, proper type attribute, focus ring via tokens
- **Loading/error states:** None built-in; use with StatePanel or Skeleton
- **Test coverage:** Indirect via usage in tests
- **Example:** `<Button variant="primary" size="lg" fullWidth onClick={() => navigate('/login')}>Sign in</Button>`
- **Status:** SHARED — keep as single source of truth

---

## Inputs & Form Fields

### TextField
- **Path:** `src/design-system/ui/TextField.tsx`
- **Export:** `TextField` (React.forwardRef)
- **Props:** `TextFieldProps` (label, value, onChange, placeholder, disabled, required, className, type, etc.)
- **Consumers:** HospitalIPD, onboarding, auth screens
- **Industry compatibility:** Shared
- **Dependencies:** design tokens
- **Accessibility:** Associated label, proper input type, focus ring
- **Loading/error states:** None built-in
- **Test coverage:** Indirect
- **Example:** `<TextField label="Email" value={email} onChange={(e) => setEmail(e.target.value)} />`
- **Status:** SHARED

### SelectField
- **Path:** `src/design-system/ui/SelectField.tsx`
- **Export:** `SelectField` (React.forwardRef)
- **Props:** `SelectFieldProps`, `SelectOption` (label, value, disabled)
- **Consumers:** HospitalIPD admit dialog
- **Industry compatibility:** Shared
- **Dependencies:** design tokens
- **Accessibility:** Native select element, associated label
- **Loading/error states:** None built-in
- **Test coverage:** Indirect
- **Status:** SHARED

### Textarea
- **Path:** `src/design-system/ui/Textarea.tsx`
- **Export:** `Textarea` (React.forwardRef)
- **Props:** `TextareaProps`
- **Consumers:** HospitalIPD admit reason field (uses native textarea instead)
- **Industry compatibility:** Shared
- **Status:** SHARED (underused — consider using in HospitalIPD)

### Checkbox / Toggle
- **Path:** `src/design-system/ui/CheckboxToggle.tsx`
- **Export:** `Checkbox`, `Toggle`
- **Props:** `CheckboxProps`, `ToggleProps`
- **Consumers:** Forms throughout
- **Industry compatibility:** Shared
- **Status:** SHARED

---

## Data Display

### DataTable
- **Path:** `src/design-system/ui/DataTable.tsx`
- **Export:** `DataTable<T>` (generic function component)
- **Props:** `DataTableProps<T>` (caption, rows: T[], columns: DataTableColumn<T>[], rowKey: (row: T) => string, onRowClick?, emptyTitle?, emptyDescription?, onResetFilters?)
- **Column:** `DataTableColumn<T>` (key, header, align?, sortable?, sortValue?, render: (row: T) => ReactNode, hideOnMobile?)
- **Consumers:** HospitalIPD, pharmacy, salon, restaurant, DiagnosticCatalogue, PatientPortal
- **Industry compatibility:** Shared
- **Dependencies:** EmptyState, design tokens
- **Accessibility:** Native table semantics, sortable column headers
- **Loading/error states:** Empty state built-in; use with Skeleton for loading
- **Test coverage:** `src/shared/ui/ui.test.tsx` (DataTable empty/rows tests)
- **Example:** `<DataTable caption="Beds" columns={columns} rows={beds} rowKey={(r) => r.id} emptyMessage="No beds" />`
- **Status:** SHARED — note: generic type inference can be tricky; cast columns/rows as `any` when needed

### StatusBadge
- **Path:** `src/design-system/ui/StatusBadge.tsx`
- **Export:** `StatusBadge`
- **Props:** `StatusBadgeProps` (tone: 'success'|'warning'|'error'|'info'|'neutral'|'offline'|'locked', label: string, compact?: boolean)
- **Consumers:** HospitalIPD, industry adapters
- **Industry compatibility:** Shared
- **Dependencies:** lucide-react, design tokens
- **Accessibility:** Color + icon (never color-only)
- **Loading/error states:** Tone conveys status
- **Test coverage:** Indirect
- **Status:** SHARED

### StatCard
- **Path:** `src/components/StatCard.tsx`
- **Export:** `StatCard`
- **Consumers:** Dashboard
- **Industry compatibility:** Shared
- **Status:** SHARED

### EmptyState
- **Path:** `src/design-system/ui/EmptyState.tsx`
- **Export:** `EmptyState`
- **Props:** `EmptyStateProps`
- **Consumers:** DataTable (internal), industry adapters
- **Industry compatibility:** Shared
- **Status:** SHARED

### Skeleton / TableSkeleton
- **Path:** `src/design-system/ui/Skeleton.tsx`
- **Export:** `Skeleton`, `TableSkeleton`, `SkeletonText`, `SkeletonBlock`, `SkeletonCircle`, `SkeletonList`, `SkeletonCard`
- **Consumers:** Loading states throughout
- **Industry compatibility:** Shared
- **Status:** SHARED

### KpiCard
- **Path:** `src/design-system/ui/KpiCard.tsx`
- **Export:** `KpiCard`
- **Consumers:** Dashboard KPIs
- **Industry compatibility:** Shared
- **Status:** SHARED

---

## Layout & Overlays

### Dialog
- **Path:** `src/design-system/ui/Dialog.tsx`
- **Export:** `Dialog`
- **Props:** `DialogProps` (open, onClose, title, description?, size: 'sm'|'md'|'lg'|'xl', children, footer?)
- **Consumers:** HospitalIPD admit dialog
- **Industry compatibility:** Shared
- **Dependencies:** focus trap, escape handling, backdrop click
- **Accessibility:** role="dialog", aria-modal, focus management, Escape closes
- **Loading/error states:** None built-in
- **Test coverage:** Indirect
- **Status:** SHARED

### Drawer
- **Path:** `src/design-system/ui/Drawer.tsx`
- **Export:** `Drawer`
- **Props:** `DrawerProps`
- **Consumers:** Mobile navigation
- **Industry compatibility:** Shared
- **Status:** SHARED

### Tabs
- **Path:** `src/design-system/ui/Tabs.tsx`
- **Export:** `Tabs`
- **Props:** `TabsProps`, `TabItem`
- **Consumers:** Industry interfaces
- **Industry compatibility:** Shared
- **Accessibility:** ArrowRight keyboard nav (tested)
- **Status:** SHARED

### StatePanel
- **Path:** `src/design-system/ui/StatePanel.tsx`
- **Export:** `StatePanel`
- **Props:** `StatePanelProps` (kind: 'loading'|'empty'|'error'|'offline'|'permissionDenied', title, onRetry?)
- **Consumers:** App loading, error states
- **Industry compatibility:** Shared
- **Status:** SHARED

### NotificationBanner
- **Path:** `src/design-system/ui/NotificationBanner.tsx`
- **Export:** `NotificationBanner`
- **Props:** `NotificationBannerProps`, `BannerTone`
- **Consumers:** Healthcare, auth
- **Industry compatibility:** Shared
- **Status:** SHARED

### BrandMark
- **Path:** `src/design-system/ui/BrandMark.tsx`
- **Export:** `BrandMark`
- **Props:** `BrandMarkProps` (showByline, size)
- **Consumers:** Auth shells, landing
- **Industry compatibility:** Shared
- **Status:** SHARED

---

## App Shell

### Shell
- **Path:** `src/app/shell/Shell.tsx`
- **Export:** `Shell`
- **Props:** session, locale, theme, toggleTheme, onSignOut, platformAdmin, children
- **Consumers:** App.tsx
- **Industry compatibility:** Shared
- **Status:** SHARED — do not create a second shell

### Sidebar
- **Path:** `src/app/shell/Sidebar.tsx`
- **Export:** `Sidebar`
- **Consumers:** Shell
- **Industry compatibility:** Shared
- **Accessibility:** Focus trap, Escape closes, keyboard navigation (tested)
- **Status:** SHARED

### Header
- **Path:** `src/app/shell/Header.tsx`
- **Export:** `Header`
- **Consumers:** Shell
- **Industry compatibility:** Shared
- **Status:** SHARED

---

## Authentication Screens

### AuthShell
- **Path:** `src/design-system/screens/AuthShell.tsx`
- **Export:** `AuthShell`
- **Props:** `AuthShellProps` (title, subtitle, children, footer?)
- **Consumers:** SignInScreen, CreateAccountScreen, ForgotPasswordScreen, VerifyEmailScreen, EmailVerifiedScreen
- **Industry compatibility:** Shared
- **Status:** SHARED — used by all auth screens

### SignInScreen, CreateAccountScreen, ForgotPasswordScreen, VerifyEmailScreen, EmailVerifiedScreen
- **Path:** `src/design-system/screens/`
- **Export:** Named screen components
- **Industry compatibility:** Shared
- **Status:** SHARED

---

## Industry-Specific Components (Do Not Duplicate Shared Patterns)

### Grocery (`src/industries/grocery/`)
- Components: `components.tsx`, `pos.components.tsx`, `returns.components.tsx`
- Status: Industry-specific, built on shared engines

### Mobile/Electronics (`src/industries/mobile/`)
- Components: `components.tsx`, `labels.ts`
- Status: Industry-specific

### Restaurant (`src/industries/restaurant/`)
- Components: `components.tsx`
- Status: Industry-specific

### Clinic (`src/industries/clinic/`)
- Components: route + service (no separate components directory)
- Status: Industry-specific

### Salon (`src/industries/salon/`)
- Components: `components.tsx`
- Status: Industry-specific

### Pharmacy (`src/industries/pharmacy/`)
- Components: route + service
- Status: Industry-specific

### Healthcare (`src/industries/healthcare/components/`)
- Components: CommandCentre, PatientsEMR, AppointmentsOPD, HospitalIPD, PatientPortal, DiagnosticCatalogue, LaboratoryIS, RadiologyIS, Primitives
- Status: DEMO/SYNTHETIC only — not production

---

## Missing Components (Catalogue Gap)

The following component types were searched for but **do not exist** as reusable shared components:
- Bottom sheet (use Dialog or Drawer instead)
- Confirmation dialog (use Dialog with confirmation buttons)
- Toast (ToastProvider exists but no toast component usage pattern established)
- File uploader (no shared file uploader component)
- Barcode scanner (no shared scanner component — hardware adapter needed)
- Product picker (no shared product picker)
- Customer picker (no shared customer picker)
- Staff picker (no shared staff picker)
- Storage location picker (no shared storage location picker — E05C gap)
- Payment dialog (no shared payment dialog)
- Invoice preview (no shared invoice preview component)
- Mobile navigation (bottom nav — Shell has drawer; mobile-specific bottom nav not built)
- Chart (no shared chart component)
- Filter bar (no shared filter bar component)
- Pagination (exists: `Pagination.tsx`)

**Guidance:** When these are needed (e.g., for G05 grocery labels, M05 electronics variants, R06 restaurant QR), extend existing shared components (Dialog, Drawer, DataTable) rather than creating new ones.
