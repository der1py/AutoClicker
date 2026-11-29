# AutoClicker — Design System

Reusable visual guidelines for every AutoClicker interface. Apply these rules to the extension, website, and future surfaces. Determine content and layout from the functional requirements, not this document.

## 1. Design principles

- Minimal, functional, clean, and lightweight. Make the primary action obvious.
- Establish hierarchy through typography, spacing, and alignment before adding colour or decoration.
- Use generous but purposeful whitespace. Group related elements and separate unrelated ones.
- Prefer familiar controls and predictable interactions. Do not add UI without a functional reason.
- Maintain the same visual language across compact and spacious interfaces; adapt layout to available space.

## 2. Design tokens

Use semantic CSS custom properties in a shared stylesheet. Do not scatter raw hex values or arbitrary spacing throughout components.

| Token | Value | Usage |
| --- | --- | --- |
| `--color-primary` | `#1565C0` | Primary actions, links, enabled controls, brand icon |
| `--color-primary-dark` | `#064D9E` | Hover/pressed primary actions, emphasis, focus outlines |
| `--color-surface` | `#FFFFFF` | Backgrounds, surfaces, text on blue |
| `--color-text` | `#000000` | Wordmark, headings, body text |
| `--color-neutral` | `#9E9E9E` | Disabled icons, secondary borders and dividers |

Use only these five base colours. Opacity variations of existing tokens are permitted for subtle borders and muted text, provided contrast remains accessible. Do not introduce additional grey hex values. Neutral grey is not suitable for normal text on white; use black or a contrast-checked muted black instead.

## 3. Typography and hierarchy

Use a shared native system sans-serif stack: `system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`. Avoid external font dependencies.

| Role | Size | Weight | Line height |
| --- | --- | --- | --- |
| Display heading | 32px (24px on compact screens) | 700 | 1.2 |
| Page heading | 24px | 700 | 1.25 |
| Section heading / wordmark | 18px | 600–700 | 1.3 |
| Body / controls | 14px | 400–500 | 1.5 |
| Supporting text | 12px | 400 | 1.5 |

- Use black for the AutoClicker wordmark and primary text; reserve blue for actions and brand emphasis.
- Use sentence case for headings, labels, and buttons. Avoid excessive bolding and uppercase text.
- Use semantic headings in logical order. Choose sizes by importance, not by screen position.

## 4. Spacing and geometry

- Spacing scale: `4, 8, 12, 16, 24, 32, 48, 64px`. Define reusable tokens such as `--space-1: 4px`.
- Use 4–8px between tightly related elements, 12–16px within groups, and 24–32px between sections. Use larger spacing for spacious web layouts when appropriate.
- Border radii: `4px` small, `8px` controls, `12px` containers; pill radius for switches only when appropriate.
- Use subtle 1px neutral-token borders when separation is needed. Prefer whitespace to unnecessary boxes.
- Avoid decorative shadows; reserve a subtle shadow for genuinely floating surfaces if needed.
- Align related elements to shared edges and keep padding consistent.

## 5. Components

- **Primary button:** blue fill, white text, 500–600 weight, 8px radius, 12px vertical / 16px horizontal padding; dark blue on hover.
- **Secondary button:** white or transparent fill, blue text and blue 1px border; same geometry as primary.
- **Text link:** blue text, underline on hover and keyboard focus; underline by default in running prose.
- **Toggle:** blue track when enabled, neutral grey when disabled/off, white thumb; clear accessible label and visible focus indicator. Distinguish an off state from a non-interactive disabled control.
- **Input:** white surface, black text, subtle border, 8px radius; dark blue focus outline.
- **Container:** white surface, optional subtle border, 12px radius and consistent padding. Do not wrap every element in a card.
- **Icons:** simple, consistent line style; typically 16–20px for utility icons and 32px for the product logo in compact interfaces. Use the existing AutoClicker crosshair assets without altering their proportions.
- **Wordmark:** AutoClicker in black, medium-to-bold weight, paired with the blue brand icon where appropriate.

## 6. Interaction and accessibility

- Provide visible hover, pressed, keyboard focus, and disabled states for interactive elements. Use a 2px dark blue focus outline with a suitable offset.
- Use native semantic controls where possible; support keyboard navigation and accessible names.
- Target WCAG AA contrast (4.5:1 normal text, 3:1 large text and applicable control boundaries). Do not rely on colour alone to communicate state.
- Prefer 44px touch targets on touch interfaces; compact desktop controls may be smaller while preserving accessible target sizes and spacing.
- Keep transitions short (100–150ms) and functional; respect `prefers-reduced-motion`.

## 7. Implementation rules

- Share design tokens and component styles between the extension and website wherever practical. Extend existing components before creating new variants.
- Adapt to available width; avoid fixed page layouts in shared components. Keep text readable and prevent horizontal overflow.
- Use the existing blue logo for branding and grey variant for inactive toolbar state. Use SVG in web UI and appropriate PNG exports for Chrome extension icon declarations.
- No gradients, glassmorphism, decorative animations, excessive shadows, unnecessary badges, or additional accent colours.
- Do not invent features, copy, or page structure merely to fill space. This document defines visual style, not product requirements.
- When requirements conflict, prioritize accessibility and functionality, then consistency and visual simplicity.
