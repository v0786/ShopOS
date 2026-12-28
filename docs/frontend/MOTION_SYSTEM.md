# ShopOS Motion Design System

**Project:** UDBHAV.AI ShopOS  
**Repo:** `/data/user/0/ai.antigem/files/home/UDBHAV-shopos` (branch `main`)  
**Owner:** Frontend / Motion  
**Status:** Draft — based on source-code audit 2026-12-28  
**Protocol:** SHOS §5 Motion design system; §7 Business functionality comes first

## 1. Motion principles

ShopOS is a business operating system, not an animation showcase. Motion must serve transaction speed, clarity, and accessibility.

- **Business workflows first:** Billing, POS, inventory, KDS, prescriptions, appointments, pharmacy operations stay fast, accessible, reliable. No animation that delays a transaction or competes with pricing/customer details/device identity.
- **Expressive animations** (slide, spring, stagger, morph, spotlight) are reserved for marketing, onboarding, and appropriate non-critical interactions (public landing, auth screens, empty states, onboarding).
- **Respect `prefers-reduced-motion`:** disable or reduce all animation when the user prefers reduced motion. `src/design-system/tokens.css` already zeros durations under `prefers-reduced-motion: reduce`.
- **Target 60 FPS** on capable devices. Prefer CSS for simple transitions; Motion (Framer Motion) only for complex React interactions if justified. GSAP/WebGL/3D only when clearly justified.
- **Avoid layout thrashing and expensive effects:** no blur filters animated on every frame, no layout-property animation (width/height/top/left) unless needed; animate opacity/transform only.

## 2. Motion modes

| Mode | Character | Where used |
|------|-----------|------------|
| Professional | Subtle, fast, restrained; fades and slides ≤ 200ms | Dashboards, POS, billing, KDS, clinics, financial confirmations |
| Expressive | Spring, stagger, morph, spotlight; 300–500ms | Public landing, onboarding, empty states, industry promo cards |
| Performance | Minimal or zero animation; instant transitions | Low-end Android devices, `prefers-reduced-motion`, high-frequency counters |

## 3. Existing motion primitives (audit)

| Primitive | Location | Status | Notes |
|-----------|----------|--------|-------|
| `transitionDuration` / `transitionEase` | `src/shared/ui/Transitions.tsx` | DONE | fast 150ms / normal 300ms / slow 500ms; ease-out/ease-in/ease-in-out |
| `transition` (enter/exit/fade classes) | `src/shared/ui/Transitions.tsx` | DONE | CSS transition classes |
| `prefersReducedMotion()` | `src/shared/ui/Transitions.tsx` | DONE | `matchMedia('(prefers-reduced-motion: reduce)')` |
| `PageTransition` | `src/shared/ui/Transitions.tsx` | DONE | route enter opacity, disabled under reduced motion |
| `--udbhav-ds-ease` / `--udbhav-ds-duration-fast/base` | `src/design-system/tokens.css` | Parallel | `--udbhav-ds-*` token set; `prefers-reduced-motion` zeroing |
| Button active scale (`active:scale-[0.99]`) | `src/design-system/ui/Button.tsx` | Parallel | micro-interaction in duplicate system |

## 4. Required motion primitives (to build — P2)

These are the SHOS-standard motion primitives. None currently exist as a registered, reusable set in `src/shared/ui/`.

| Primitive | Purpose | Mode | Status |
|-----------|---------|------|--------|
| SlideIn | enter from edge | Professional / Expressive | Planned |
| FadeIn | opacity enter/exit | Professional | Planned |
| StaggerGroup | sequential child reveal | Expressive | Planned |
| ScaleIn | scale + opacity enter | Professional | Planned |
| MorphButton | state-changing button (save→saved) | Professional | Planned |
| MagneticButton | button pulls toward cursor | Expressive (non-critical only) | Planned |
| AnimatedTabs | sliding tab indicator | Professional | Planned |
| AnimatedCounter | numeric roll-up | Professional (dashboard KPIs) | Planned |
| SkeletonHandoff | skeleton → content crossfade | Professional | Planned |
| ExpandableCard | accordion-style expand | Professional | Planned |
| OriginAwareMenu | context menu anchored to trigger | Professional | Planned |
| SearchExpand | search field expands on focus | Professional | Planned |
| HoldToConfirm | long-press destructive confirm | Professional (destructive actions) | Planned |
| VelocityTilt | tilt on pointer move | Expressive (landing only) | Planned |
| PageTransition | route transition (exists — formalize) | Professional | Exists |
| AnimatedDrawer | slide-in drawer | Professional | Planned |
| ProgressButton | submit + progress fill | Professional | Planned |

Implementation note: build these in `src/shared/ui/motion/` (or extend `src/shared/ui/Transitions.tsx`) consuming `--udbhav-*` tokens, with `prefers-reduced-motion` gating. Do NOT add a new animation library unless CSS is insufficient; verify bundle impact.

## 5. Reduced-motion contract

- `prefersReducedMotion()` must gate every primitive.
- `src/design-system/tokens.css` already sets `--udbhav-ds-duration-fast/base` to `0ms` and forces `animation-duration: 0.01ms`, `transition-duration: 0.01ms`, `scroll-behavior: auto` under `prefers-reduced-motion: reduce`.
- Components using the duplicate `--udbhav-ds-*` token set must inherit the same reduced-motion behavior during consolidation.

## 6. Where motion is allowed / forbidden

| Context | Allowed | Forbidden |
|---------|---------|-----------|
| Public landing / onboarding | expressive: spring, stagger, morph, spotlight, VelocityTilt | none (non-critical) |
| Dashboard KPI cards | AnimatedCounter, SkeletonHandoff, subtle fade | large 3D/GL |
| POS / billing / KDS | instant, subtle fade only | any animation delaying tender confirmation |
| Clinic / prescriptions | minimal, no auto-motion video | autoplay, flashing |
| Financial confirmation | none beyond pressed state | celebratory confetti, sound |

## 7. References

- `src/shared/ui/Transitions.tsx` — existing transitions utility
- `src/design-system/tokens.css` — `--udbhav-ds-*` motion tokens + reduced-motion override
- SHOS §5 — full motion design system requirements
- SHOS §7 — business functionality comes first
