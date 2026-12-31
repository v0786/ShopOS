# ShopOS Frontend Reference Library

**Project:** UDBHAV.AI ShopOS  
**Repo:** `/data/user/0/ai.antigem/files/home/UDBHAV-shopos` (branch `main`)  
**Owner:** Frontend / UX  
**Status:** Draft — based on source-code audit 2026-12-28  
**Protocol:** SHOS §1 Research sources; §8 Persistent frontend intelligence

## 1. Purpose

Records component and pattern research sources, implementation status, reuse opportunities, dependencies, accessibility, licensing, and testing requirements for the ShopOS frontend. Maintained per SHOS §8 so every future frontend agent follows this protocol.

## 2. Component sources studied

| Source | Type | Relevance to ShopOS | Status |
|--------|------|---------------------|--------|
| shadcn/ui | component library | Button, Dialog, DataTable, Tabs patterns (accessible, copy/paste) | Reference only — ShopOS uses original components, no vendor UI lib |
| Radix UI | primitives | Dialog, Tabs, focus-trap, keyboard navigation patterns | Reference only |
| Aceternity UI / Magic UI / 21st.dev | expressive UI | morph, spotlight, gradient mesh, aurora — for public/landing only | Reference only (P3, expressive) |
| Motion / Framer Motion | animation | SlideIn, FadeIn, StaggerGroup, AnimatePresence patterns | Candidate if CSS insufficient |
| GSAP | animation | complex motion only when justified | Not adopted |
| Lucide | icons | `lucide-react` already installed (MIT) | Adopted |
| Tailwind CSS | utility CSS | installed v4.3.3 via `@tailwindcss/vite` | Adopted |
| Vaul | drawer | drawer primitive (if Drawer promoted to shared/ui) | Candidate |
| Recharts | charts | dashboard analytics (E14 reports) | Candidate |
| Tremor | dashboards | dashboard component patterns | Reference only |
| Spline / Rive / Lottie | 3D/motion | only when justified | Not adopted |

## 3. Design references studied

| Reference | Relevance |
|-----------|-----------|
| Linear | fast, keyboard-driven, restrained colour; status via icon+label |
| Stripe | clean forms, clear numeric hierarchy, INR-aware amounts |
| Vercel | dark/light theme, polished marketing, subtle motion |
| Notion | dense tables, compact cards, toggle states |
| Apple | typography hierarchy, touch targets, reduced motion |
| Shopify | retail POS density, compact tables, touch-first counter UI |
| Raycast | command palette, keyboard shortcuts, focused interactions |

**Do not** blindly copy entire websites. Adapt patterns to ShopOS's retail/INDIA-first context.

## 4. Modern patterns evaluated (SHOS §2)

| Pattern | ShopOS fit | Where | Status |
|---------|-----------|-------|--------|
| Bento grids | dashboard KPI/layout | dashboard | Reference |
| Animated sidebars | shell navigation | `src/app/shell/` | Exists |
| Slide / spring / stagger | industry cards | landing | Planned (P2/P3) |
| Shared-element transitions | industry preview | landing | Planned (P3) |
| Scroll-driven animations | landing reveal | landing | Planned (P3) |
| Magnetic buttons | CTA | landing | Planned (P3, non-critical) |
| Animated tabs | section switching | `Tabs` exists | Exists |
| Skeleton-to-content | loading states | `Skeleton` exists | Exists |
| Animated counters | dashboard KPIs | `StatCard` | Planned (P2) |
| Expandable cards | detail disclosure | industry adapters | Planned (P2) |
| Spotlight effects | landing hero | landing | Planned (P3) |
| Gradient meshes / aurora | landing background | landing | Planned (P3) |
| Glassmorphism | landing header | `LandingScreen` backdrop-blur | Exists |
| Command palette | search | not implemented | Planned |
| Mobile bottom sheets | mobile navigation | `Sidebar` mobile drawer | Exists |
| Swipe gestures | mobile lists | not implemented | Planned |
| Interactive charts | E14 reporting | not implemented | Candidate |
| Animated form validation | inline errors | `Field` error state | Exists |
| Multi-step onboarding | onboarding flow | `onboarding.tsx` | Exists |
| Optimistic UI | offline drafts | `optimistic.ts` | Exists |
| Context-aware menus | actions | not implemented | Planned |
| Microinteractions | button press | `active:scale` | Exists (design-system only) |
| View transitions | route change | `PageTransition` exists | Exists |
| Container queries | responsive cards | not implemented | Planned |
| Responsive data tables | `DataTable` horizontal scroll | Exists |
| Virtualized lists | long lists | not implemented | Planned |

## 5. Dependencies inventory (frontend)

| Package | Version | Role | License | Status |
|---------|---------|------|---------|--------|
| react | ^19.2.8 | framework | MIT | Adopted |
| react-dom | ^19.2.8 | framework | MIT | Adopted |
| tailwindcss | ^4.3.3 | styling | MIT | Adopted |
| @tailwindcss/vite | ^4.3.3 | Tailwind Vite plugin | MIT | Adopted |
| lucide-react | ^1.56.0 | icons | MIT | Adopted |
| @supabase/supabase-js | ^2.117.3 | backend client | MIT | Adopted |
| pdfjs-dist | ^6.4.299 | PDF rendering | Apache-2.0 | Adopted |
| tesseract.js | ^7.0.0 | OCR | Apache-2.0 | Adopted |
| read-excel-file | ^9.3.12 | Excel import | MIT | Adopted |
| @fontsource-variable/bodoni-moda | ^5.3.1 | display font | OFL | Adopted |
| vitest / jsdom / @testing-library/* | ^5/^30/^16 | testing | MIT | Adopted |
| oxlint | ^1.81.0 | linting | MPL-2.0 / MIT | Adopted |
| typescript | ~6.0.2 | type checking | Apache-2.0 | Adopted |
| vite | ^8.3.0 | build tool | MIT | Adopted |

**Not installed (intentionally):** no shadcn/ui, Radix, Framer Motion, GSAP, Recharts, Spline, Rive, Lottie, Vaul. Any addition requires license/security review per REUSE-ASSESSMENT.md and SHOS §1.

## 6. Accessibility requirements (SHOS §6)

- Keyboard operability, visible focus rings (`--udbhav-borderFocus`, 2px).
- ARIA labels, `aria-invalid`, `aria-describedby`, `aria-live` (alert/polite).
- `prefers-reduced-motion` respected.
- 44px minimum touch targets.
- WCAG AA contrast; light + dark modes.
- Status never by colour alone (icon + label).
- en/hi/mr support; Noto Sans Devanagari/Bengali/Oriya fallbacks.
- No horizontal overflow; `max-w-full wrap-anywhere` on long identifiers.

## 7. Testing requirements

- vitest + jsdom + `@testing-library/react`.
- Shared UI primitives: `ui.test.tsx` (8/8 pass: double-submit guard, aria-invalid/describedby, Dialog Escape, DataTable empty/rows, Tabs keyboard nav, non-color badges).
- Patterns: `patterns.test.tsx` (6/6 pass).
- Skeleton: `skeleton.test.tsx`; LazyImage: `lazyImage.test.tsx`; Transitions: `transitions.test.tsx`.
- Run before completion: `npm run typecheck`, `npm run lint`, `npm test` (targeted + full suite).
- Browser/responsive checks on phone (xs–sm), tablet (sm–lg), desktop (lg+).

## 8. Maintenance

Update this file whenever a component is added, removed, retired, or a dependency is added/removed. Keep in sync with `docs/frontend/COMPONENT_REGISTRY.md` and `AGENTS.md`.

## 9. References

- `REUSE-ASSESSMENT.md` — reuse/license decision record
- `implementation/REUSE-EXECUTION.md` — reuse execution
- `docs/design-tokens.md` — D01 token contracts
- `docs/frontend/DESIGN_INTELLIGENCE.md` — design state & audit findings
- `docs/frontend/MOTION_SYSTEM.md` — motion system
- `docs/frontend/INDUSTRY_THEMES.md` — industry themes
- `AGENTS.md` — agent operating instructions
