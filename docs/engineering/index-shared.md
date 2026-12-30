# Current source index — shared

Pinned to 8c5d0e16e355ddd8e7134e0e3e6c3839c69a31a9. Static TypeScript AST; line numbers may drift after edits. Use the actual source and its callers. Imports include external modules; symbols include local declarations and types. Not a reachability or semantic proof. See [runbook](README.md).

### [`src/components/StatCard.tsx:1`](../../src/components/StatCard.tsx#L1) (146 lines)

Imports/re-exports: `react`

Symbols (declarations, not evidence of behavior):
- L14 export `StatCardProps`
- L31 local `toneStyles`
- L38 local `formatValue(value: string \| number): ReactNode`
- L49 export `StatCard({ label, value, tone = 'success', interactive = false, onClick, description, className = '', }: StatCardProps)`
- L61 local `handleActivate()`
- L68 local `handleKeyDown(event: KeyboardEvent<HTMLDivElement>)`
- L119 export `statCardVariants`


### [`src/design-system/screens/AuthShell.tsx:1`](../../src/design-system/screens/AuthShell.tsx#L1) (33 lines)

Imports/re-exports: `../../app/router`, `../ui`

Symbols (declarations, not evidence of behavior):
- L4 export `AuthShellProps`
- L11 export `AuthShell({ title, subtitle, children, footer }: AuthShellProps)`


### [`src/design-system/screens/CreateAccountScreen.tsx:1`](../../src/design-system/screens/CreateAccountScreen.tsx#L1) (128 lines)

Imports/re-exports: `react`, `lucide-react`, `../../app/router`, `../../features/auth/authService`, `../../shared/i18n/translations`, `../../shared/tokens`, `../ui`, `./AuthShell`

Symbols (declarations, not evidence of behavior):
- L10 export `CreateAccountScreen({ locale }: { locale: Locale })`
- L21 local `handleSubmit(e: React.FormEvent)`


### [`src/design-system/screens/EmailVerifiedScreen.tsx:1`](../../src/design-system/screens/EmailVerifiedScreen.tsx#L1) (57 lines)

Imports/re-exports: `lucide-react`, `../../app/router`, `../ui`, `./AuthShell`

Symbols (declarations, not evidence of behavior):
- L13 export `EmailVerifiedScreen()`


### [`src/design-system/screens/ForgotPasswordScreen.tsx:1`](../../src/design-system/screens/ForgotPasswordScreen.tsx#L1) (75 lines)

Imports/re-exports: `react`, `../../app/router`, `../../features/auth/authService`, `../../shared/i18n/translations`, `../../shared/tokens`, `../ui`, `./AuthShell`

Symbols (declarations, not evidence of behavior):
- L9 export `ForgotPasswordScreen({ locale }: { locale: Locale })`
- L17 local `handleSubmit(e: React.FormEvent)`


### [`src/design-system/screens/LandingScreen.tsx:1`](../../src/design-system/screens/LandingScreen.tsx#L1) (348 lines)

Imports/re-exports: `react`, `lucide-react`, `../../app/router`, `../../shared/i18n/translations`, `../../shared/tokens`, `../../shared/theme`, `../ui`, `../assets/images/hero_indian_retail_counter_1798231980486.jpg`, `../assets/images/industry_cafe_counter_1798231981795.jpg`, `../assets/images/industry_electronics_repair_1798231980328.jpg`

Symbols (declarations, not evidence of behavior):
- L28 export `LandingScreenProps`
- L34 export `LandingScreen({ locale, theme, toggleTheme }: LandingScreenProps)`


### [`src/design-system/screens/SignInScreen.tsx:1`](../../src/design-system/screens/SignInScreen.tsx#L1) (113 lines)

Imports/re-exports: `react`, `lucide-react`, `../../app/router`, `../../features/auth/authService`, `../../shared/i18n/translations`, `../../shared/tokens`, `../ui`, `./AuthShell`

Symbols (declarations, not evidence of behavior):
- L10 export `SignInScreen({ locale }: { locale: Locale })`
- L20 local `handleSubmit(e: React.FormEvent)`


### [`src/design-system/screens/VerifyEmailScreen.tsx:1`](../../src/design-system/screens/VerifyEmailScreen.tsx#L1) (84 lines)

Imports/re-exports: `react`, `lucide-react`, `../../app/router`, `../ui`, `./AuthShell`, `../../features/auth/authService`

Symbols (declarations, not evidence of behavior):
- L8 export `VerifyEmailScreen()`
- L15 local `resendVerification(event: React.FormEvent)`


### [`src/design-system/ui/BrandMark.tsx:1`](../../src/design-system/ui/BrandMark.tsx#L1) (40 lines)

Imports/re-exports: `react`

Symbols (declarations, not evidence of behavior):
- L3 export `BrandMarkProps`
- L9 export `BrandMark({ compact = false, showByline = false, size = 'md', })`


### [`src/design-system/ui/Button.tsx:1`](../../src/design-system/ui/Button.tsx#L1) (77 lines)

Imports/re-exports: `react`, `lucide-react`

Symbols (declarations, not evidence of behavior):
- L4 export `ButtonVariant`
- L5 export `ButtonSize`
- L7 export `ButtonProps`
- L16 local `VARIANT_CLASSES`
- L29 local `SIZE_CLASSES`
- L36 export `Button`


### [`src/design-system/ui/CheckboxToggle.tsx:1`](../../src/design-system/ui/CheckboxToggle.tsx#L1) (118 lines)

Imports/re-exports: `react`, `lucide-react`

Symbols (declarations, not evidence of behavior):
- L4 export `CheckboxProps`
- L13 export `Checkbox({ label, description, checked, onChange, disabled = false, id, })`
- L64 export `ToggleProps`
- L73 export `Toggle({ label, description, checked, onChange, disabled = false, id, })`


### [`src/design-system/ui/DataTable.tsx:1`](../../src/design-system/ui/DataTable.tsx#L1) (174 lines)

Imports/re-exports: `react`, `lucide-react`, `./EmptyState`

Symbols (declarations, not evidence of behavior):
- L5 export `DataTableColumn`
- L15 export `DataTableProps`
- L26 export `DataTable({ caption, rows, columns, rowKey, onRowClick, emptyTitle = 'No matching records', emptyDescription = 'Adjust your search or filters to see records here.', onResetFilters, }: DataTableProps<T>)`
- L57 local `toggleSort(key: string)`


### [`src/design-system/ui/Dialog.tsx:1`](../../src/design-system/ui/Dialog.tsx#L1) (139 lines)

Imports/re-exports: `react`, `lucide-react`

Symbols (declarations, not evidence of behavior):
- L4 export `DialogProps`
- L14 local `SIZE_MAP`
- L21 local `getFocusableElements(container: HTMLElement): HTMLElement[]`
- L29 export `Dialog({ open, onClose, title, description, size = 'md', children, footer, })`
- L51 local `onKeyDown(event: KeyboardEvent)`


### [`src/design-system/ui/Drawer.tsx:1`](../../src/design-system/ui/Drawer.tsx#L1) (136 lines)

Imports/re-exports: `react`, `lucide-react`

Symbols (declarations, not evidence of behavior):
- L4 export `DrawerProps`
- L14 export `Drawer({ open, onClose, title, description, side = 'right', children, footer, })`
- L31 local `getFocusables()`
- L41 local `handleKey(e: KeyboardEvent)`


### [`src/design-system/ui/EmptyState.tsx:1`](../../src/design-system/ui/EmptyState.tsx#L1) (43 lines)

Imports/re-exports: `react`, `./Button`

Symbols (declarations, not evidence of behavior):
- L4 export `EmptyStateProps`
- L13 export `EmptyState({ icon, title, description, actionLabel, onAction, secondaryAction, })`


### [`src/design-system/ui/KpiCard.tsx:1`](../../src/design-system/ui/KpiCard.tsx#L1) (67 lines)

Imports/re-exports: `react`

Symbols (declarations, not evidence of behavior):
- L3 export `KpiCardProps`
- L12 local `DELTA_COLOR`
- L19 export `KpiCard({ label, value, context, delta, deltaTone = 'neutral', onClick, })`


### [`src/design-system/ui/NotificationBanner.tsx:1`](../../src/design-system/ui/NotificationBanner.tsx#L1) (64 lines)

Imports/re-exports: `react`, `lucide-react`

Symbols (declarations, not evidence of behavior):
- L4 export `BannerTone`
- L6 export `NotificationBannerProps`
- L13 local `BANNER_STYLES`
- L36 export `NotificationBanner({ tone, title, description, action, })`


### [`src/design-system/ui/Pagination.tsx:1`](../../src/design-system/ui/Pagination.tsx#L1) (58 lines)

Imports/re-exports: `react`, `lucide-react`, `./Button`

Symbols (declarations, not evidence of behavior):
- L5 export `PaginationProps`
- L13 export `Pagination({ page, totalPages, totalItems, pageSize, onPageChange, })`


### [`src/design-system/ui/SelectField.tsx:1`](../../src/design-system/ui/SelectField.tsx#L1) (80 lines)

Imports/re-exports: `react`, `lucide-react`

Symbols (declarations, not evidence of behavior):
- L4 export `SelectOption`
- L10 export `SelectFieldProps`
- L18 export `SelectField`


### [`src/design-system/ui/Skeleton.tsx:1`](../../src/design-system/ui/Skeleton.tsx#L1) (39 lines)

Imports/re-exports: `react`

Symbols (declarations, not evidence of behavior):
- L3 export `SkeletonProps`
- L7 export `Skeleton({ className = 'h-4 w-full' })`
- L14 export `TableSkeleton({ rows = 5, cols = 5, })`


### [`src/design-system/ui/StatePanel.tsx:1`](../../src/design-system/ui/StatePanel.tsx#L1) (168 lines)

Imports/re-exports: `react`, `lucide-react`, `./EmptyState`, `./Skeleton`, `./Button`

Symbols (declarations, not evidence of behavior):
- L14 export `StatePanelKind`
- L23 export `StatePanelProps`
- L32 export `StatePanel({ kind, title, description, actionLabel, onAction, skeletonRows = 5, })`


### [`src/design-system/ui/StatusBadge.tsx:1`](../../src/design-system/ui/StatusBadge.tsx#L1) (64 lines)

Imports/re-exports: `react`, `lucide-react`

Symbols (declarations, not evidence of behavior):
- L12 export `StatusTone`
- L14 export `StatusBadgeProps`
- L20 local `TONE_MAP`
- L51 export `StatusBadge({ tone, label, compact = false })`


### [`src/design-system/ui/Tabs.tsx:1`](../../src/design-system/ui/Tabs.tsx#L1) (134 lines)

Imports/re-exports: `react`

Symbols (declarations, not evidence of behavior):
- L3 export `TabItem`
- L10 export `TabsProps`
- L18 export `Tabs({ items, activeId, onChange, ariaLabel, variant = 'underline', })`
- L27 local `handleKeyDown(event: React.KeyboardEvent, idx: number)`


### [`src/design-system/ui/TextField.tsx:1`](../../src/design-system/ui/TextField.tsx#L1) (95 lines)

Imports/re-exports: `react`

Symbols (declarations, not evidence of behavior):
- L3 export `TextFieldProps`
- L12 export `TextField`


### [`src/design-system/ui/Textarea.tsx:1`](../../src/design-system/ui/Textarea.tsx#L1) (55 lines)

Imports/re-exports: `react`

Symbols (declarations, not evidence of behavior):
- L3 export `TextareaProps`
- L9 export `Textarea`


### [`src/design-system/ui/Toast.tsx:1`](../../src/design-system/ui/Toast.tsx#L1) (93 lines)

Imports/re-exports: `react`, `lucide-react`

Symbols (declarations, not evidence of behavior):
- L4 export `ToastTone`
- L6 local `ToastItem`
- L13 local `ToastContextValue`
- L17 local `ToastContext`
- L19 export `ToastProvider({ children })`
- L88 export `useToast(): ToastContextValue`


### [`src/design-system/ui/index.ts:1`](../../src/design-system/ui/index.ts#L1) (54 lines)

Imports/re-exports: `./BrandMark`, `./Button`, `./TextField`, `./SelectField`, `./Textarea`, `./CheckboxToggle`, `./StatusBadge`, `./NotificationBanner`, `./Skeleton`, `./Dialog`, `./Drawer`, `./Tabs`, `./EmptyState`, `./StatePanel`, `./KpiCard`, `./DataTable`, `./Pagination`, `./Toast`


### [`src/shared/cache.ts:1`](../../src/shared/cache.ts#L1) (84 lines)

Symbols (declarations, not evidence of behavior):
- L9 export `CacheEntry`
- L14 export `TTLCache`
- L73 export `createNamespacedCache(namespace: string, defaultTtlMs?: number)`


### [`src/shared/cookies.ts:1`](../../src/shared/cookies.ts#L1) (85 lines)

Symbols (declarations, not evidence of behavior):
- L17 export `COOKIE_PATH`
- L18 export `COOKIE_SAME_SITE`
- L21 export `setSecureCookie(name: string, value: string, options: { maxAgeSeconds?: number; secure?: boolean } = {}): void`
- L41 export `getCookie(name: string): string \| null`
- L50 export `removeCookie(name: string): void`
- L61 export `CookieSecurityReport`
- L68 export `inspectSessionCookieSecurity(): CookieSecurityReport`


### [`src/shared/debounce.ts:1`](../../src/shared/debounce.ts#L1) (65 lines)

Symbols (declarations, not evidence of behavior):
- L8 export `DebouncedFunction`
- L15 export `debounce(callback: T, delay: number): DebouncedFunction<T>`
- L23 local `invoke()`


### [`src/shared/hash.ts:1`](../../src/shared/hash.ts#L1) (23 lines)

Symbols (declarations, not evidence of behavior):
- L11 export `djb2Hash(text: string): string`
- L20 export `stableRequestHash(value: unknown): string`


### [`src/shared/health.ts:1`](../../src/shared/health.ts#L1) (70 lines)

Imports/re-exports: `../lib/supabase`

Symbols (declarations, not evidence of behavior):
- L10 export `HealthCheckResult`
- L19 local `timedCheck(fn: () => Promise<unknown>)`
- L36 export `healthCheck(): Promise<HealthCheckResult>`
- L66 export `readinessCheck(): Promise<boolean>`

Literal transport calls (dynamic names / SQL strings require reading service):
- L41 `supabase.from(profiles)`


### [`src/shared/i18n/format.ts:1`](../../src/shared/i18n/format.ts#L1) (40 lines)

Imports/re-exports: `../tokens`

Symbols (declarations, not evidence of behavior):
- L3 local `INTL_LOCALE`
- L10 export `formatINR(amount: number, locale: Locale = 'en'): string`
- L21 export `formatQty(quantity: number, unit = '', decimalPlaces = 3): string`
- L31 export `formatDateTimeIST(iso: string, locale: Locale = 'en'): string`


### [`src/shared/i18n/translations.ts:1`](../../src/shared/i18n/translations.ts#L1) (378 lines)

Imports/re-exports: `../tokens`

Symbols (declarations, not evidence of behavior):
- L5 export `TRANSLATIONS`
- L358 export `TranslationKey`
- L360 local `TranslationDictionary`
- L363 export `t(locale: Locale, key: TranslationKey, params?: Record<string, string \| number>): string`


### [`src/shared/idempotency.ts:1`](../../src/shared/idempotency.ts#L1) (39 lines)

Imports/re-exports: `./hash`

Symbols (declarations, not evidence of behavior):
- L15 export `createIdempotencyKey(namespace: string, payload: unknown): string`
- L26 export `isValidIdempotencyKey(key: string): boolean`
- L35 export `getIdempotencyNamespace(key: string): string \| null`


### [`src/shared/imageFormat.ts:1`](../../src/shared/imageFormat.ts#L1) (66 lines)

Symbols (declarations, not evidence of behavior):
- L8 local `webpSupport`
- L9 local `avifSupport`
- L15 export `isWebPSupported(): boolean`
- L36 export `isAVIFSupported(): boolean`
- L58 export `bestImageFormat(candidates: ('webp' \| 'avif' \| 'jpeg' \| 'png')[]): 'webp' \| 'avif' \| 'jpeg' \| 'png'`


### [`src/shared/logger.ts:1`](../../src/shared/logger.ts#L1) (105 lines)

Symbols (declarations, not evidence of behavior):
- L8 export `LogLevel`
- L10 local `LogContext`
- L14 local `LogEntry`
- L21 local `LEVEL_ORDER`
- L28 local `currentLevel`
- L33 export `setLogLevel(level: LogLevel): void`
- L40 local `log(level: LogLevel, message: string, context?: LogContext): void`
- L69 export `debug(message: string, context?: LogContext): void`
- L76 export `info(message: string, context?: LogContext): void`
- L83 export `warn(message: string, context?: LogContext): void`
- L90 export `error(message: string, context?: LogContext): void`
- L97 export `createLogger(defaultContext: LogContext)`


### [`src/shared/offline-indicator.tsx:1`](../../src/shared/offline-indicator.tsx#L1) (56 lines)

Imports/re-exports: `react`

Symbols (declarations, not evidence of behavior):
- L12 export `OfflineIndicatorProps`
- L20 export `OfflineIndicator({ offlineMessage = 'You are offline. Changes will sync when you reconnect.', className, }: OfflineIndicatorProps)`
- L31 local `onOnline()`
- L32 local `onOffline()`


### [`src/shared/optimistic.ts:1`](../../src/shared/optimistic.ts#L1) (92 lines)

Symbols (declarations, not evidence of behavior):
- L11 export `OptimisticAction`
- L23 export `OptimisticUI`
- L72 export `optimisticUpdate(current: T, updater: (draft: T) => T): { apply: () => T revert: (previous: T) => void value: () => T }`


### [`src/shared/pagination.ts:1`](../../src/shared/pagination.ts#L1) (79 lines)

Symbols (declarations, not evidence of behavior):
- L9 export `PaginationInput`
- L16 export `PaginationResult`
- L26 export `DEFAULT_PAGE_SIZE`
- L27 export `MAX_PAGE_SIZE`
- L32 export `normalizePagination(input: PaginationInput): { page: number pageSize: number offset: number }`
- L49 export `paginate(rows: T[], total: number, input: PaginationInput): PaginationResult<T>`
- L71 export `paginationLimitOffset(input: PaginationInput): { limit: number offset: number sql: string }`


### [`src/shared/patterns/StatePanel.tsx:1`](../../src/shared/patterns/StatePanel.tsx#L1) (103 lines)

Imports/re-exports: `react`, `../i18n/translations`, `../tokens`, `../ui`

Symbols (declarations, not evidence of behavior):
- L6 export `WorkflowStateKind`
- L8 export `StatePanelProps`
- L18 export `StatePanel({ kind, locale = 'en', title, description, onRetry, action, }: StatePanelProps)`


### [`src/shared/patterns/index.ts:1`](../../src/shared/patterns/index.ts#L1) (12 lines)

Imports/re-exports: `../i18n/translations`, `../i18n/format`, `./StatePanel`, `./usePosShortcuts`, `./posShortcuts`, `./validation`


### [`src/shared/patterns/posShortcuts.tsx:1`](../../src/shared/patterns/posShortcuts.tsx#L1) (33 lines)

Imports/re-exports: `../ui`

Symbols (declarations, not evidence of behavior):
- L3 export `PosQuickAmountsProps`
- L10 export `PosQuickAmounts({ amounts, onSelect, currencySymbol = '₹', }: PosQuickAmountsProps)`


### [`src/shared/patterns/usePosShortcuts.ts:1`](../../src/shared/patterns/usePosShortcuts.ts#L1) (30 lines)

Imports/re-exports: `react`

Symbols (declarations, not evidence of behavior):
- L3 export `PosShortcutHandlers`
- L10 export `usePosShortcuts(handlers: PosShortcutHandlers, enabled = true)`
- L13 local `onKeyDown(e: KeyboardEvent)`


### [`src/shared/patterns/usePosShortcuts.tsx:1`](../../src/shared/patterns/usePosShortcuts.tsx#L1) (37 lines)

Imports/re-exports: `react`

Symbols (declarations, not evidence of behavior):
- L9 export `PosShortcutHandlers`
- L15 export `usePosShortcuts({ onFocusSearch, onCheckout, onCancel, }: PosShortcutHandlers)`
- L21 local `handleKey(e: KeyboardEvent)`


### [`src/shared/patterns/validation.ts:1`](../../src/shared/patterns/validation.ts#L1) (46 lines)

Imports/re-exports: `../i18n/translations`, `../tokens`

Symbols (declarations, not evidence of behavior):
- L4 local `GSTIN_REGEX`
- L5 local `PHONE_IN_REGEX`
- L7 export `validateRequired(value: string \| null \| undefined, fieldLabel: string, locale: Locale = 'en'): string \| undefined`
- L18 export `validatePositiveAmount(value: number, fieldLabel: string, locale: Locale = 'en'): string \| undefined`
- L29 export `validateGstin(value: string, locale: Locale = 'en'): string \| undefined`
- L38 export `validatePhoneIN(value: string, locale: Locale = 'en'): string \| undefined`


### [`src/shared/rateLimiter.ts:1`](../../src/shared/rateLimiter.ts#L1) (77 lines)

Symbols (declarations, not evidence of behavior):
- L9 export `RateLimitConfig`
- L16 export `RateLimitResult`
- L25 export `RateLimiter`
- L74 export `createRateLimiter(config: RateLimitConfig): RateLimiter`


### [`src/shared/rbac.ts:1`](../../src/shared/rbac.ts#L1) (118 lines)

Symbols (declarations, not evidence of behavior):
- L13 export `Role`
- L15 export `Action`
- L31 local `ROLE_INHERITS`
- L39 local `ROLE_ACTIONS`
- L79 local `actionsFor(role: Role): Set<Action>`
- L94 local `ROLE_ACTION_SETS`
- L105 export `can(role: unknown, action: unknown): boolean`
- L111 export `roleActions(role: unknown): Action[]`
- L117 export `ROLES`


### [`src/shared/security-events.ts:1`](../../src/shared/security-events.ts#L1) (122 lines)

Symbols (declarations, not evidence of behavior):
- L14 export `SecurityEventCategory`
- L23 export `SecurityEvent`
- L45 export `SECURITY_ACTIONS`
- L68 local `SECRET_KEYS`
- L85 local `sanitizeDetail(detail: Record<string, unknown> \| null \| undefined)`
- L102 export `buildSecurityEvent(event: SecurityEvent)`
- L119 export `isSecurityEvent(action: string): boolean`


### [`src/shared/security.ts:1`](../../src/shared/security.ts#L1) (134 lines)

Symbols (declarations, not evidence of behavior):
- L18 local `DANGEROUS_ATTRS`
- L20 local `SCRIPT_TAGS`
- L21 local `JS_URL`
- L22 local `DATA_URL`
- L23 local `VB_URL`
- L31 export `sanitizeHtml(value: unknown): string`
- L56 export `sanitizeRichText(value: unknown): string`
- L75 export `CSRF_COOKIE_NAME`
- L77 export `CSRF_HEADER_NAME`
- L80 export `generateCsrfToken(): string`
- L97 export `getCsrfTokenCookie(): string \| null`
- L106 export `setCsrfTokenCookie(token: string): void`
- L112 export `clearCsrfTokenCookie(): void`
- L118 export `csrfHeaders(): HeadersInit`
- L126 export `validateCsrfToken(headerToken: string \| null, cookieToken: string \| null): boolean`


### [`src/shared/theme.ts:1`](../../src/shared/theme.ts#L1) (57 lines)

Imports/re-exports: `./tokens`

Symbols (declarations, not evidence of behavior):
- L14 local `root`
- L17 local `flattenTokens(tokens: Record<string, unknown>, prefix: string, out: Record<string, string> = {}): Record<string, string>`
- L33 export `applyTheme(theme: 'light' \| 'dark'): ThemeTokens`


### [`src/shared/tokens.ts:1`](../../src/shared/tokens.ts#L1) (399 lines)

Symbols (declarations, not evidence of behavior):
- L20 export `breakpoints`
- L35 export `Breakpoint`
- L39 export `media`
- L53 export `spacing`
- L69 export `SpacingScale`
- L76 export `fontSize`
- L87 export `lineHeight`
- L94 export `fontWeight`
- L101 export `letterTracking`
- L109 export `fontFamily`
- L158 export `ColorTheme`
- L161 export `neutral`
- L176 export `green`
- L187 export `status`
- L195 export `light`
- L253 export `dark`
- L311 export `resolveTheme(theme: ColorTheme)`
- L315 export `ThemeTokens`
- L318 export `layout`
- L353 export `locale`
- L365 export `Locale`
- L368 export `zIndex`
- L380 export `ZIndex`
- L383 export `defaultTheme`
- L386 export `cssVariable`
- L392 export `isBreakpoint(value: string): value is Breakpoint`
- L396 export `isLocale(value: string): value is Locale`


### [`src/shared/ui/Button.tsx:1`](../../src/shared/ui/Button.tsx#L1) (91 lines)

Imports/re-exports: `react`

Symbols (declarations, not evidence of behavior):
- L3 export `ButtonVariant`
- L4 export `ButtonSize`
- L6 export `ButtonProps`
- L14 local `VARIANT_STYLES`
- L37 local `SIZE_CLASSES`
- L43 export `Button`


### [`src/shared/ui/DataTable.tsx:1`](../../src/shared/ui/DataTable.tsx#L1) (118 lines)

Imports/re-exports: `react`

Symbols (declarations, not evidence of behavior):
- L3 export `ColumnDef`
- L10 export `DataTableProps`
- L20 export `DataTable({ caption, columns, rows, getRowKey, emptyMessage = 'No records found.', onRowClick, }: DataTableProps<T>)`


### [`src/shared/ui/Dialog.tsx:1`](../../src/shared/ui/Dialog.tsx#L1) (108 lines)

Imports/re-exports: `react`

Symbols (declarations, not evidence of behavior):
- L3 export `DialogProps`
- L13 export `Dialog({ open, title, description, onClose, children, footer, closeOnBackdrop = true, }: DialogProps)`
- L41 local `handleKey(e: KeyboardEvent)`


### [`src/shared/ui/Feedback.tsx:1`](../../src/shared/ui/Feedback.tsx#L1) (107 lines)

Symbols (declarations, not evidence of behavior):
- L1 export `StatusTone`
- L3 local `TONE_MAP`
- L26 export `StatusBadgeProps`
- L33 export `StatusBadge({ tone, label, className = '' }: StatusBadgeProps)`
- L53 export `NotificationBannerProps`
- L62 export `NotificationBanner({ tone, title, message, onDismiss, className, }: NotificationBannerProps)`


### [`src/shared/ui/Field.tsx:1`](../../src/shared/ui/Field.tsx#L1) (142 lines)

Imports/re-exports: `react`

Symbols (declarations, not evidence of behavior):
- L3 export `TextFieldProps`
- L10 export `TextField`
- L68 export `SelectOption`
- L74 export `SelectFieldProps`
- L81 export `SelectField`


### [`src/shared/ui/LazyImage.tsx:1`](../../src/shared/ui/LazyImage.tsx#L1) (42 lines)

Imports/re-exports: `react`

Symbols (declarations, not evidence of behavior):
- L11 export `LazyImageProps`
- L21 export `LazyImage({ src, alt, width, height, className = '', ...props }: LazyImageProps)`


### [`src/shared/ui/Skeleton.tsx:1`](../../src/shared/ui/Skeleton.tsx#L1) (100 lines)

Symbols (declarations, not evidence of behavior):
- L14 export `SkeletonText({ width = 'full', className = '', }: { width?: string className?: string })`
- L40 export `SkeletonBlock({ className = '' }: { className?: string })`
- L52 export `SkeletonCircle({ className = '' }: { className?: string })`
- L66 export `SkeletonList({ count = 3, className = '', }: { count?: number className?: string })`
- L85 export `SkeletonCard({ className = '' }: { className?: string })`


### [`src/shared/ui/Tabs.tsx:1`](../../src/shared/ui/Tabs.tsx#L1) (100 lines)

Imports/re-exports: `react`

Symbols (declarations, not evidence of behavior):
- L3 export `TabItem`
- L10 export `TabsProps`
- L17 export `Tabs({ ariaLabel, items, activeId, onChange }: TabsProps)`
- L25 local `handleKeyDown(e: KeyboardEvent<HTMLButtonElement>, currentIdx: number)`


### [`src/shared/ui/Transitions.tsx:1`](../../src/shared/ui/Transitions.tsx#L1) (79 lines)

Imports/re-exports: `react`

Symbols (declarations, not evidence of behavior):
- L13 export `transitionDuration`
- L22 export `transitionEase`
- L31 export `transition`
- L45 export `prefersReducedMotion(): boolean`
- L56 export `PageTransition({ children, className = '', }: { children: React.ReactNode className?: string })`


### [`src/shared/ui/index.ts:1`](../../src/shared/ui/index.ts#L1) (35 lines)

Imports/re-exports: `./Button`, `./Field`, `./Dialog`, `./DataTable`, `./Tabs`, `./Feedback`, `../../components/StatCard`, `./Skeleton`, `./LazyImage`, `./Transitions`


### [`src/shared/with-timeout.ts:1`](../../src/shared/with-timeout.ts#L1) (81 lines)

Symbols (declarations, not evidence of behavior):
- L12 export `FetchTimeoutResult`
- L20 export `FetchTimeoutOptions`
- L34 export `fetchWithTimeout(input: RequestInfo \| URL, options: FetchTimeoutOptions = {}): Promise<FetchTimeoutResult<T>>`
- L45 local `unbind()`
