# Pharmora — Premium Medical SaaS Design System (Option 1)

## Color Tokens
| Purpose | HEX | Usage |
|---|---|---|
| Primary Brand | `#0F766E` | Primary buttons, active highlights, brand badges |
| Primary Hover | `#115E59` | Button hover states |
| Primary Active | `#134E4A` | Pressed states |
| Secondary Accent | `#0D9488` | Charts, secondary accents, icons |
| Light Accent | `#2DD4BF` | Active sidebar indicator, dark-surface highlights |
| Mint Background | `#CCFBF1` | Hero accents, feature icon badges |
| Soft Teal Surface | `#F0FDFA` | Subtle highlight banners, hover tints |
| Sidebar / Heading | `#0F172A` | Dark navy sidebar, primary headings |
| Body Text | `#334155` | Standard body copy |
| Muted Text | `#475569` | Captions, table headers, secondary labels |
| Page Background | `#F8FAFC` | Main workspace & public page canvas |
| Card Background | `#FFFFFF` | Cards, dialogs, tables |
| Borders | `#E2E8F0` | Card borders, dividers, inputs |
| Success | `#047857` | Paid, in-stock, valid expiry |
| Warning | `#B45309` | Low stock, expiring soon, trial ending |
| Danger | `#B91C1C` | Expired, out of stock, destructive actions |
| Information | `#2563EB` | Informational badges |

## Surface Balance
- ~70% neutral white & `#F8FAFC` surfaces
- ~20% slate & `#0F172A` navy elements
- ~10% `#0F766E` / `#0D9488` teal accents

## Typography
- **Headings:** `Plus Jakarta Sans` (weights 600, 700, 800)
- **Body:** `Inter` (weights 400, 500, 600)
- **Numeric Values:** `font-variant-numeric: tabular-nums` on all KPIs, prices, quantities, and tables.

## Component Rules
- Button radius: `8px–10px` (`rounded-lg`)
- Card radius: `12px–16px` (`rounded-xl` / `rounded-2xl`)
- Transitions: `150ms–250ms`
- No excessive glassmorphism, neon glows, or decorative animations.
- Respect `prefers-reduced-motion`.
