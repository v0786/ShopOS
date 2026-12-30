# ShopOS Route Registry

**Router:** `src/app/router.tsx` (minimal client-side router)  
**Route definitions:** `src/app/App.tsx` (WorkspaceRoute function)  
**Rule:** Register screens using the existing router. Do not create a second router or independent dashboard shell.

---

## Public Routes (No Authentication Required)

| URL | Screen Component | Parent Layout | Authentication | Permission | Entitlement | Navigation Entry | Industry | Tests |
|-----|-----------------|---------------|----------------|------------|-------------|------------------|----------|-------|
| `/` | `LandingScreen` | None (AuthShell pattern) | No | None | None | Hero CTA | All | Accessibility test |
| `/login` | `SignInScreen` | None (AuthShell) | No | None | None | — | All | Accessibility test |
| `/register` | `CreateAccountScreen` | None (AuthShell) | No | None | None | — | All | Accessibility test |
| `/forgot-password` | `ForgotPasswordScreen` | None (AuthShell) | No | None | None | — | All | Accessibility test |
| `/verify-email` | `VerifyEmailScreen` | None (AuthShell) | No | None | None | — | All | — |
| `/email-verified?email_verified=1` | `EmailVerifiedScreen` | None (AuthShell) | No | None | None | — | All | — |

## Authenticated Routes (Workspace Required)

| URL | Screen Component | Parent Layout | Authentication | Permission | Entitlement | Navigation Entry | Industry | Tests |
|-----|-----------------|---------------|----------------|------------|-------------|------------------|----------|-------|
| `/onboarding` | `OnboardingRoute` | Shell | Yes | None | None | After login (no workspace) | All | Accessibility + integration |
| `/dashboard` | `DashboardRoute` | Shell | Yes | Member | Workspace access | Sidebar "Dashboard" | All | Accessibility + integration |
| `/grocery` | `GroceryRoute` (lazy) | Shell | Yes | Member | Industry=grocery + modules | Sidebar | Grocery | — |
| `/grocery/pos` | `GroceryPOSRoute` (lazy) | Shell | Yes | Member | modules includes 'sales' | POS | Grocery | — |
| `/grocery/returns` | `GroceryReturnsRoute` (lazy) | Shell | Yes | Member | modules includes 'sales' | Returns | Grocery | — |
| `/restaurant` | `RestaurantRoute` (lazy) | Shell | Yes | Member | Industry=restaurant + modules | Sidebar | Restaurant | — |
| `/clinic` | `ClinicRoute` (lazy) | Shell | Yes | Member | Industry=clinic | Sidebar | Clinic | — |
| `/pharmacy` | `PharmacyRoute` (lazy) | Shell | Yes | Member | Industry=pharmacy | Sidebar | Pharmacy | Synthetic only |
| `/salon` | `SalonRoute` (lazy) | Shell | Yes | Member | Industry=salon + modules includes 'appointments' | Sidebar | Salon | — |
| `/mobile` | `MobileRoute` (lazy) | Shell | Yes | Member | Industry=mobile + modules | Sidebar | Mobile | — |
| `/healthcare` | `HealthcareRoute` | Shell | Yes | Member | Demo watermark | Sidebar | Healthcare | Demo only |

## Platform Routes (Platform Admin Only)

| URL | Screen Component | Parent Layout | Authentication | Permission | Entitlement | Navigation Entry | Industry | Tests |
|-----|-----------------|---------------|----------------|------------|-------------|------------------|----------|-------|
| `/platform` | `PlatformRoute` | Shell | Yes | Platform admin | `hasPlatformAccess()` | Platform nav | Platform | — |

---

## Route Guards

| Guard | Location | Behavior |
|-------|----------|----------|
| Auth required | `App.tsx` WorkspaceRoute | Redirects to `/onboarding` if no workspace |
| Platform admin | `App.tsx` + `hasPlatformAccess()` | `/platform` route; denies non-platform users |
| Industry module | `App.tsx` WorkspaceRoute | Checks `workspace.modules.includes(module)` |
| Industry match | `App.tsx` WorkspaceRoute | Checks `workspace.industry === 'X'` |
| Entitlement | `src/modules/entitlements/service.ts` | `has_workspace_entitlement()` / `get_organization_access_state()` |

---

## Navigation Structure

**Sidebar** (`src/app/shell/Sidebar.tsx`):
- Dashboard
- Industry-specific sections (based on `workspace.industry` and `workspace.modules`)
- Settings
- Sign out

**Header** (`src/app/shell/Header.tsx`):
- Branch selector (combobox)
- Global search (searchbox)
- Quick actions
- User menu (sign out)

---

## Routes Missing / Not Built

The following routes referenced in task requirements do **not exist** yet:
- Customer QR ordering route (restaurant customer-facing, public)
- QR scan validation endpoint
- Restaurant KDS tablet route (landscape-optimized)
- Consultant mobile workflow route (P12 SA10)
- Executive mobile field workflow route (P12 SA09)
- Internal operations screens (P12 SA05–SA14)
- Hardware configuration route (P14 I07)
- Merchant subscription/upgrade workspace (P06 U07)
- Mandatory merchant signup/terms review (P06 U06)

---

## Route Registration Pattern

```tsx
// In App.tsx WorkspaceRoute
if (workspace.industry === 'grocery' && workspace.access.has_access) {
  if (pathname === '/grocery' && workspace.modules.includes('stock')) {
    return <LazyRoute loader={() => import('../industries/grocery/route')} locale={locale} />
  }
}
```

**Pattern:** Lazy-load industry routes via `LazyRoute`, gate on `workspace.industry` + `workspace.modules.includes(module)` + `workspace.access.has_access`.
