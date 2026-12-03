# Yearmix design system

## Direction

Yearmix is an editorial digital-recap product: dark forest surfaces, bright evidence markers, oversized type, abstract circular geometry and high-contrast story cards. The interface should feel energetic without borrowing another recap product's trade dress.

Design dials: variance 8/10, motion 7/10, density 5/10.

## Core tokens

| Role | Value |
| --- | --- |
| Forest | `#101A16` |
| Forest raised | `#1A2922` |
| Paper | `#F4F5EF` |
| White | `#FFFEF8` |
| Acid lime | `#C9FF52` |
| Lavender | `#D9C8FF` |
| Peach | `#FFC9A8` |
| Sky | `#A9E7FF` |
| Coral / focus | `#FF7F6D` |

- Use semantic CSS variables rather than ad-hoc component colors.
- Body copy is at least 16px. Labels are normally 14px; compact metadata may use 12px.
- Use a system sans stack so privacy-sensitive screens do not make font requests.
- Headings use tight tracking and strong weights; body text keeps a relaxed 1.5-1.7 line height.
- Spacing follows a 4/8px rhythm. Desktop content tops out near 1180px.

## Components

- Primary buttons are acid lime on forest, 48px minimum height, pill-shaped and paired with Lucide line icons where useful.
- Cards use thin borders, restrained radii and color as a structural surface rather than decoration.
- Story screens use one dominant number or phrase, a quiet evidence sentence and circular geometry.
- Status always includes text; color is never the only signal.
- File inputs have visible labels, adjacent errors, progress feedback and an escape route.

## Interaction

- Use opacity and transform motion, normally 180-560ms, with the shared deceleration curve.
- Story chapters auto-advance only when reduced motion is off and always expose pause, replay and direct chapter controls.
- Every pointer action has a keyboard equivalent. Focus rings are coral and at least 3px.
- Touch targets are at least 44px and remain clear of mobile safe areas.
- `prefers-reduced-motion` leaves all content visible and disables continuous movement.

## Responsive behavior

- Mobile: one primary column, 14px side gutters, full-width primary actions and no horizontal page scroll.
- Tablet: two-column catalogs and data panels when content remains readable.
- Desktop: asymmetric hero and dashboard grids, with long copy constrained to a readable measure.
- Landscape story layouts reduce display type before hiding controls or evidence copy.

## Avoid

- Platform logo imitation or third-party trade dress
- Generic gradients, glossy glass panels, emoji icons and decorative stock imagery
- Hidden import limits, unsupported connections presented as live, or sample numbers presented as user data
- Low-contrast gray text, gesture-only navigation and animation that blocks interaction
