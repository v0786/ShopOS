# Current source index — app

Pinned to 8c5d0e16e355ddd8e7134e0e3e6c3839c69a31a9. Static TypeScript AST; line numbers may drift after edits. Use the actual source and its callers. Imports include external modules; symbols include local declarations and types. Not a reachability or semantic proof. See [runbook](README.md).

### [`src/app/App.tsx:1`](../../src/app/App.tsx#L1) (223 lines)

Imports/re-exports: `react`, `./app.css`, `../modules/platform/service`, `./routes/platform`, `./router`, `../shared/theme`, `../shared/tokens`, `../shared/i18n/translations`, `../shared/patterns`, `./shell/Shell`, `../design-system/screens/LandingScreen`, `../design-system/screens/SignInScreen`, `../design-system/screens/CreateAccountScreen`, `../design-system/screens/ForgotPasswordScreen`, `../design-system/screens/VerifyEmailScreen`, `../design-system/screens/EmailVerifiedScreen`, `./routes/dashboard`, `./routes/onboarding`, `./routes/menu`, `./LazyRoute`, `../features/auth/authService`, `./providers/workspace-provider`

Symbols (declarations, not evidence of behavior):
- L25 local `DEFAULT_LOCALE`
- L27 local `applyStoredTheme()`
- L36 export `App()`
- L40 local `AppRoutes()`
- L93 local `toggleTheme()`
- L153 local `WorkspaceRoute({ locale }: { locale: Locale })`


### [`src/app/LazyRoute.tsx:1`](../../src/app/LazyRoute.tsx#L1) (85 lines)

Imports/re-exports: `react`, `../shared/patterns`, `../shared/tokens`, `../shared/i18n/translations`

Symbols (declarations, not evidence of behavior):
- L15 local `RouteModule`
- L16 local `RouteComponent`
- L17 local `RouteLoader`
- L19 local `LazyRouteProps`
- L27 local `lazyCache`
- L30 local `resolveComponent(mod: RouteModule, exportName = 'default'): RouteComponent`
- L41 local `getLazyComponent(loader: RouteLoader, exportName: string): React.LazyExoticComponent<RouteComponent>`
- L60 export `LazyRoute({ loader, exportName = 'default', locale, fallbackElement, }: LazyRouteProps)`


### [`src/app/providers/workspace-provider.tsx:1`](../../src/app/providers/workspace-provider.tsx#L1) (81 lines)

Imports/re-exports: `react`, `../../modules/workspace`, `../../shared/patterns`, `../../shared/tokens`

Symbols (declarations, not evidence of behavior):
- L6 local `Selection`
- L8 export `WorkspaceContextValue`
- L16 local `WorkspaceContext`
- L18 export `useWorkspace()`
- L23 local `loadSelection(key: string): Selection`
- L31 export `WorkspaceProvider({ userId, locale, children }: { userId: string locale: Locale children: ReactNode })`
- L50 local `refresh(organizationId?: string)`


### [`src/app/router.tsx:1`](../../src/app/router.tsx#L1) (58 lines)

Imports/re-exports: `react`

Symbols (declarations, not evidence of behavior):
- L12 local `RouterContextValue`
- L17 local `RouterContext`
- L19 export `RouterProvider({ children }: { children: ReactNode })`
- L36 local `onPopState()`
- L45 export `useRouter()`
- L51 export `useNavigate()`
- L55 export `usePathname()`


### [`src/app/routes/dashboard.tsx:1`](../../src/app/routes/dashboard.tsx#L1) (151 lines)

Imports/re-exports: `react`, `../../modules/workspace`, `../../shared/ui`, `../../shared/patterns`, `../../shared/i18n/format`, `../../shared/i18n/translations`, `../../shared/tokens`, `../providers/workspace-provider`, `../router`

Symbols (declarations, not evidence of behavior):
- L11 export `DashboardRoute({ locale }: { locale: Locale })`
- L60 local `ReportProps`
- L69 local `BranchReport({ locale, organizationId, storeId, days, moduleId, modules }: ReportProps)`
- L93 local `retry()`


### [`src/app/routes/forgot-password.tsx:1`](../../src/app/routes/forgot-password.tsx#L1) (87 lines)

Imports/re-exports: `react`, `../router`, `../../shared/ui`, `../../shared/ui/Field`, `../../shared/ui/Feedback`, `../../shared/i18n/translations`, `../../shared/tokens`, `../../features/auth/authService`

Symbols (declarations, not evidence of behavior):
- L11 export `ForgotPasswordRouteProps`
- L15 export `ForgotPasswordRoute({ locale }: ForgotPasswordRouteProps)`
- L22 local `handleSubmit(e: React.FormEvent)`


### [`src/app/routes/landing.tsx:1`](../../src/app/routes/landing.tsx#L1) (153 lines)

Imports/re-exports: `../router`, `../../shared/ui/Button`, `../../shared/i18n/translations`

Symbols (declarations, not evidence of behavior):
- L5 local `LandingRouteProps`
- L9 local `features`
- L15 local `industries`
- L23 local `trust`
- L25 export `LandingRoute({ locale }: LandingRouteProps)`


### [`src/app/routes/login.tsx:1`](../../src/app/routes/login.tsx#L1) (117 lines)

Imports/re-exports: `react`, `../router`, `../../shared/ui`, `../../shared/ui/Field`, `../../shared/ui/Feedback`, `../../shared/i18n/translations`, `../../shared/tokens`, `../../features/auth/authService`

Symbols (declarations, not evidence of behavior):
- L11 export `LoginRouteProps`
- L15 export `LoginRoute({ locale }: LoginRouteProps)`
- L23 local `handleSubmit(e: React.FormEvent)`


### [`src/app/routes/menu/cart.ts:1`](../../src/app/routes/menu/cart.ts#L1) (90 lines)

Symbols (declarations, not evidence of behavior):
- L7 export `CartLine`
- L16 local `STORAGE_KEY`
- L18 local `read(): CartLine[]`
- L29 local `write(lines: CartLine[])`
- L35 export `cartStore`
- L85 local `handler(e: CustomEvent)`


### [`src/app/routes/menu/index.tsx:1`](../../src/app/routes/menu/index.tsx#L1) (662 lines)

Imports/re-exports: `react`, `../../../lib/supabase`, `../../../shared/patterns`, `../../../shared/ui`, `../../../shared/i18n/translations`, `../../../shared/tokens`, `./cart`

Symbols (declarations, not evidence of behavior):
- L21 local `MenuItem`
- L45 local `QrTokenContext`
- L56 local `CustomerMenuRouteProps`
- L61 export `CustomerMenuRoute({ locale, qrToken }: CustomerMenuRouteProps)`
- L171 local `addToCart(item: MenuItem)`
- L182 local `openCustomize(item: MenuItem)`
- L188 local `closeCustomize()`
- L194 local `toggleModifier(groupId: string, optionId: string)`
- L209 local `isModifierSelected(groupId: string, optionId: string)`
- L212 local `modifiersPrice()`
- L225 local `addCustomizedToCart()`
- L237 local `submitOrder()`
- L434 local `DishCard({ item, locale, onAdd, }: { item: MenuItem locale: Locale onAdd: (item: MenuItem) => void })`
- L443 local `formatPrice(paise: number)`
- L494 local `CartBar({ locale, onCheckout, }: { locale: Locale onCheckout: () => void })`
- L526 local `DishDetailsDialog({ item, locale, selections, qty, onToggle, onChangeQty, onAdd, onClose, }: { item: MenuItem locale: Locale selections: Record<string, string[]> qty: number onToggle: (groupId: string, optionId: string) => void onChangeQty: (v: number) => void onAdd: () => void onClose: () => void })`
- L545 local `formatPrice(paise: number)`
- L635 local `modifiersPriceFor(item: MenuItem, selections: Record<string, string[]>): number`
- L650 local `isModifierSelectedFor(_itemId: string, groupId: string, optionId: string, selections: Record<string, string[]>): boolean`
- L659 local `formatPrice(paise: number)`

Literal transport calls (dynamic names / SQL strings require reading service):
- L88 `supabase.rpc(validate_qr_token)` named args: `p_token`
- L108 `supabase.rpc(join_dining_session)` named args: `p_session_code, p_display_name`
- L136 `supabase.rpc(get_public_menu)` named args: `p_session_code`
- L250 `supabase.rpc(place_customer_order)` named args: `p_guest_token, p_customer_name, p_customer_phone, p_payment_method, p_items, p_idempotency_key`


### [`src/app/routes/onboarding.tsx:1`](../../src/app/routes/onboarding.tsx#L1) (175 lines)

Imports/re-exports: `react`, `../../modules/workspace`, `../../shared/ui`, `../../shared/patterns/validation`, `../../shared/tokens`, `../providers/workspace-provider`, `../router`

Symbols (declarations, not evidence of behavior):
- L9 local `steps`
- L10 local `payments`
- L14 local `toggle(values: string[], id: string)`
- L18 export `OnboardingRoute({ locale }: { locale: Locale })`
- L51 local `submit(event: React.FormEvent<HTMLFormElement>)`


### [`src/app/routes/platform.tsx:1`](../../src/app/routes/platform.tsx#L1) (177 lines)

Imports/re-exports: `react`, `../../shared/i18n/format`, `../../shared/i18n/translations`, `../../shared/patterns`, `../../shared/tokens`, `../../shared/ui`, `../../shared/pagination`, `../../modules/platform/labels`, `../../modules/platform/service`

Symbols (declarations, not evidence of behavior):
- L14 local `DEFAULT_PAGE_SIZE`
- L15 local `Selection`
- L17 export `PlatformRoute({ locale, onDenied }: { locale: Locale; onDenied: () => void })`
- L36 local `reload(next: typeof query)`
- L55 local `confirm()`
- L80 local `actionButton(workspace: PlatformWorkspace, action: Action)`


### [`src/app/routes/register.tsx:1`](../../src/app/routes/register.tsx#L1) (120 lines)

Imports/re-exports: `react`, `../router`, `../../shared/ui`, `../../shared/ui/Field`, `../../shared/ui/Feedback`, `../../shared/i18n/translations`, `../../shared/tokens`, `../../features/auth/authService`

Symbols (declarations, not evidence of behavior):
- L11 export `RegisterRouteProps`
- L15 export `RegisterRoute({ locale }: RegisterRouteProps)`
- L24 local `handleSubmit(e: React.FormEvent)`


### [`src/app/shell/Header.tsx:1`](../../src/app/shell/Header.tsx#L1) (99 lines)

Imports/re-exports: `react`, `../../shared/ui/Feedback`, `../../shared/i18n/translations`, `../../shared/tokens`

Symbols (declarations, not evidence of behavior):
- L7 export `HeaderProps`
- L18 export `Header({ locale = 'en', menuOpen = false, menuRef, userName, theme, toggleTheme, onSignOut, onMenuToggle, }: HeaderProps)`


### [`src/app/shell/Shell.tsx:1`](../../src/app/shell/Shell.tsx#L1) (77 lines)

Imports/re-exports: `react`, `./Sidebar`, `./Header`, `../../shared/tokens`

Symbols (declarations, not evidence of behavior):
- L9 export `ShellProps`
- L19 export `Shell({ session, locale, theme, toggleTheme, onSignOut, platformAdmin, children }: ShellProps)`
- L30 local `close()`
- L37 local `handleSignOut()`


### [`src/app/shell/Sidebar.tsx:1`](../../src/app/shell/Sidebar.tsx#L1) (151 lines)

Imports/re-exports: `../../modules/workspace`, `../providers/workspace-provider`, `../../modules/platform/labels`, `../router`, `../../shared/ui`, `../../shared/i18n/translations`, `../../shared/tokens`

Symbols (declarations, not evidence of behavior):
- L11 export `SidebarProps`
- L20 export `Sidebar({ open, platformAdmin, onClose, userName, onSignOut, locale, }: SidebarProps)`
- L58 local `handleItemClick(path: string)`


### [`src/config/env.ts:1`](../../src/config/env.ts#L1) (44 lines)

Symbols (declarations, not evidence of behavior):
- L1 export `PublicEnv`
- L6 local `EnvSource`
- L8 local `required(source: EnvSource, key: string): string`
- L16 export `parsePublicEnv(source: EnvSource): PublicEnv`
- L37 export `getPublicEnv(): PublicEnv`


### [`src/lib/dbClient.ts:1`](../../src/lib/dbClient.ts#L1) (49 lines)

Imports/re-exports: `./supabase`, `../modules/catalogue/types`

Symbols (declarations, not evidence of behavior):
- L11 export `createSupabaseDbClient(): DbClient`
- L49 export `dbClient`

Literal transport calls (dynamic names / SQL strings require reading service):
- L32 `supabase.rpc(execute_sql)` named args: `sql, params`
- L40 `supabase.rpc(execute_sql)` named args: `sql, params`


### [`src/lib/supabase.ts:1`](../../src/lib/supabase.ts#L1) (24 lines)

Imports/re-exports: `@supabase/supabase-js`, `../config/env`

Symbols (declarations, not evidence of behavior):
- L4 local `clientInstance`
- L6 export `getSupabase(): SupabaseClient`
- L14 export `supabase`


### [`src/main.tsx:1`](../../src/main.tsx#L1) (12 lines)

Imports/re-exports: `react`, `react-dom/client`, `./app/App`
