# ShopOS Industry Themes

**Project:** UDBHAV.AI ShopOS  
**Repo:** `/data/user/0/ai.antigem/files/home/UDBHAV-shopos` (branch `main`)  
**Owner:** Frontend / UX  
**Status:** Draft — based on source-code audit 2026-12-28  
**Protocol:** SHOS §4 Industry design systems; §6 Professional visual standards

## 1. Theme philosophy

One shared design system (`--udbhav-*` tokens, `src/shared/tokens.ts`) powers every dashboard, Super Admin portal, and industry adapter. Industry identity is expressed only through **Layer C accent tokens** — additive colour accents that never override semantic tokens (success/warning/error/info/offline/locked) or break accessibility.

**Never** create six separate implementations of the same component merely to change colours. Industry variation = token swap + optional accent, not duplicated components.

## 2. Token architecture

- **Layer A — Foundation (`--udbhav-*`):** neutral, green primary, status colours, typography, spacing, breakpoints, shadows, z-index. Defined in `src/shared/tokens.ts`, applied via `src/shared/theme.ts`. One light + one dark theme.
- **Layer C — Industry accents (`--udbhav-ds-industry-*`):** additive accent colours per industry, defined in `src/design-system/tokens.css`. Resolved per screen via industry context.

Semantic tokens (success/warning/error/info/offline/locked) are **never overridden** by industry accents.

## 3. Industry palette map

| Industry | Layer C accent | Palette description | Where used | Motion |
|----------|----------------|---------------------|------------|--------|
| public / landing | `--udbhav-ds-industry-public` (`#2563eb`) | sky blue, lilac, electric blue | marketing, onboarding, auth | Expressive |
| premium / workspace | `--udbhav-ds-industry-premium` (`#c5a572`) | oatmeal, ivory, taupe, charcoal, champagne | default multi-industry shell | Professional |
| grocery | `--udbhav-ds-industry-grocery` (`#16a34a`) | lime, emerald, forest green | counter, stock, billing | Professional |
| restaurant | `--udbhav-ds-industry-restaurant` (`#0e7490`) | turquoise, teal, navy | KDS, tables, orders | Professional |
| clinic | `--udbhav-ds-industry-clinic` (`#c2410c`) | peach, coral, rust | patient, consultation | Professional (restrained) |
| pharmacy | `--udbhav-ds-industry-pharmacy` (`#0891b2`) | mint, cyan, medical blue | batches, expiry, prescriptions | Professional (restrained) |
| salon | `--udbhav-ds-industry-salon` (`#c084fc`) | champagne, dusty rose, plum | appointments, services | Professional |
| electronics | `--udbhav-ds-industry-electronics` (`#4f46e5`) | indigo, electric blue, violet | IMEI, repair, serial | Professional |
| finance | `--udbhav-ds-industry-finance` (`#475569`) | slate, executive navy, muted gold | reports, finance | Professional |
| inventory | `--udbhav-ds-industry-inventory` (`#b45309`) | amber, graphite | stock transfers, locations | Professional |
| admin | `--udbhav-ds-industry-admin` (`#a89a8c`) | taupe, charcoal | Super Admin | Professional |
| platform | `--udbhav-ds-industry-platform` (`#6d28d9`) | obsidian, violet | platform internal | Professional |

Note: Layer C tokens currently live in the **parallel** `src/design-system/tokens.css` (`--udbhav-ds-*`), not the approved `--udbhav-*` system. During the P0 design-system consolidation (see COMPONENT_REGISTRY.md), Layer C industry accents should be re-expressed under the single token contract.

## 4. Visual standards per industry

All industries must follow SHOS §6:
- Fewer unnecessary borders; strong typography hierarchy.
- Button text never wraps unintentionally (`whitespace-nowrap` / `truncate`).
- Consistent spacing tokens (4px base grid).
- Keyboard focus rings preserved (`--udbhav-borderFocus`).
- Same-hue colour variations; eased gradients where appropriate.
- Tinted shadows on coloured surfaces.
- No horizontal overflow.
- WCAG contrast; light and dark modes.
- en/hi/mr translations; INR `₹` amounts; Indian numbering.
- Status communicated with icon + label, never colour alone.

## 5. Where expressive motion is allowed

Per MOTION_SYSTEM.md:
- Expressive (spring/stagger/morph/spotlight) only on public landing, onboarding, and non-critical interactions.
- Professional (subtle, ≤200ms) on dashboards, POS, billing, KDS, clinics, financial confirmations.
- Minimal/zero on low-end Android and `prefers-reduced-motion`.

## 6. Required actions

1. **P0-1:** Consolidate `--udbhav-ds-*` (design-system/tokens.css) into the single `--udbhav-*` token contract (`src/shared/tokens.ts`). Preserve Layer C industry accents as additive overrides.
2. **P1:** Register industry accent tokens in `src/shared/tokens.ts` so all components (shared/ui and industry adapters) consume one token set.
3. **P1:** Ensure every industry adapter uses `src/shared/ui/` primitives (not the duplicate `src/design-system/ui/`) so industry theming is a token change, not a component change.
4. **P3:** Premium visual refinements on public/landing pages only (futuristic sky blue/lilac/electric blue), restrained elsewhere.

## 7. References

- `src/shared/tokens.ts` — Layer A foundation tokens
- `src/design-system/tokens.css` — Layer C industry accents (parallel, to be consolidated)
- `INDUSTRY_THEME_SYSTEM.md` — repository-level theme architecture (Layer A/B/C)
- `docs/design.md` — product & interaction design
- `docs/frontend/DESIGN_INTELLIGENCE.md` — overall design state
- `docs/frontend/MOTION_SYSTEM.md` — motion per industry context
