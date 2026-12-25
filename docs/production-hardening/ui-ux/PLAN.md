# ShopOS — PH-UX UI/UX Optimization Plan

**Branch:** `hardening/ui-ux`  
**Source:** `docs/production-hardening/MASTER-PLAN.md` §PH-UX  
**Status:** Planning — all 10 tasks UNAUDITED until checked against latest main  
**Owner:** Orchestrator (assigns frontend implementer + independent QA)

## Phase objective

LCP <= 2.5s, CLS <= 0.1, INP <= 200ms; responsive accessible UI; consistent design system; error/offline states; mobile-first optimization.

## Requirements audit (against latest main)

| Task | Requirement | Audit status | Evidence |
|------|-------------|--------------|----------|
| UX-01 | Responsive layouts | PARTIAL | Tailwind CSS v4 with mobile-first breakpoints (`src/shared/tokens.ts`), responsive sidebar, but not all industry views verified responsive. |
| UX-02 | Smooth transitions | TODO | No transition/animation patterns, no motion config, no reduced-motion support. |
| UX-03 | Skeleton loaders | TODO | No skeleton loader components, no loading state placeholders. |
| UX-04 | Empty states | PARTIAL | `StatePanel` in `src/shared/patterns/` has empty/error/offline/permissionDenied variants (D03). Not all views use them. |
| UX-05 | Optimistic UI with failure recovery | TODO | No optimistic updates, no rollback on failure, no conflict recovery UI. |
| UX-06 | Layout shift prevention | TODO | No CLS budget, no image dimension attributes, no font-display swap, no layout shift measurement. |
| UX-07 | Accessibility | PARTIAL | D04 accessibility review covers keyboard, accessible names, phone/tablet/desktop, light/dark contrast. `accessibility.test.tsx` (4 tests). Not comprehensive across all components. |
| UX-08 | Mobile-first optimization | PARTIAL | Tailwind mobile-first breakpoints, touch quick amounts (F2/F8/Escape POS shortcuts). Not all views verified on mobile. |
| UX-09 | Consistent design system | PARTIAL | D01–D04 complete: tokens, primitives, patterns, accessibility review. `src/shared/ui/`, `src/shared/tokens.ts`, `src/shared/theme.ts`. |
| UX-10 | Error and offline states | PARTIAL | `StatePanel` covers error/offline states (D03). PWA offline drafts (I03) exist but no offline indicator UI. |

## Acceptance targets (from MASTER-PLAN §Acceptance and safeguards)

- LCP <= 2.5s, CLS <= 0.1, INP <= 200ms
- Accessibility review across all views
- No vendor UI/branding

## Execution approach

- Tasks run on branch `hardening/ui-ux`
- Frontend owns: all 10 tasks (UX-01 to UX-10)
- Independent QA validates accessibility, responsive behavior, Core Web Vitals
- Max one frontend implementer (UI work is coupled) plus independent QA
- Additive only — preserve existing design system tokens and components

## Tracker

See `docs/production-hardening/ui-ux/TRACKER.md` for per-task status.

## Coordination

- Shared with: PH-PERF (Core Web Vitals overlap), PH-REL (error/offline states)
- Coordination file: `docs/production-hardening/AGENT-COORDINATION.md`
