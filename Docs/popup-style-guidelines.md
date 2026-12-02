# Popup style guidelines

Every floating menu, picker, and panel in the app follows these rules. The shared pieces live in [popup.tsx](../app/src/app/components/popup/popup.tsx). These rules are strict. When a popup needs something different, list it under [Deviations](#deviations) with the reason.

## Shared components

| Export | Use it for | Classes |
|---|---|---|
| `PopupContainer` | The outer box of a menu, dropdown, or panel. A `div` that takes all `div` props, including `ref`. | `popupClassName` plus your `className` |
| `popupClassName` | The container classes, for a container that cannot be a `PopupContainer` | `rounded-[12px] border-[0.75px] border-border-map bg-surface-canvas p-1.5 shadow-lg` |
| `popupRowClassName` | A menu row: a button, link, or checkbox label | `template-body-small w-full cursor-pointer rounded-[5px] px-2 py-1.5 text-left text-text-primary hover:bg-surface-translucent-placeholder-2 focus-visible:outline-2 focus-visible:outline-border-selected` |
| `PopupDivider` | A rule between header, sections, and body | `-mx-1.5 my-1.5 border-t-[0.75px] border-border-map` with `aria-hidden` |

### Container

- Pass only positioning, width, overflow, layout (`flex flex-col`), and text color through `className`, for example `fixed z-50 w-48` or `absolute right-0 top-full z-30 mt-1 w-56 max-w-[80vw] overflow-hidden`.
- Do not pass padding, radius, border, background, or shadow. These come from `popupClassName`. Tailwind does not resolve class conflicts by order, so an override may not win.
- Keep `role`, `aria-*`, `data-testid`, `ref`, and `style` on the `PopupContainer` itself.

Computed values:

| Property | Value |
|---|---|
| Radius | 12px |
| Padding | 6px |
| Border | 0.75px `--border-map` (`rgb(120 120 120 / 20%)`). Chrome renders it as 1px at 1x DPR. |
| Background | `--surface-canvas` (`#ffffff`) |
| Shadow | `shadow-lg`: `0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)`. Every popup these guidelines cover uses it, with no custom `shadow-[...]`, including the status picker. |

### Rows

- The row height is 28px: 16px line height plus `py-1.5`.
- Rows sit flush with no gap. Do not add `gap-*`, `space-y-*`, or row margins.
- Text is `template-body-small` (Roboto 12px, weight 400, line height 16px, letter spacing 0.4px) in `text-text-primary`.
- Hover fills with `--surface-translucent-placeholder-2` (`rgb(120 120 128 / 8%)`). Keyboard focus draws a 2px `--border-selected` (`#0d99ff`) outline.
- A row with an icon, a checkbox, or trailing content appends `flex items-center gap-2`. A row that can hold long text also appends `min-w-0 overflow-hidden` and puts the text in `min-w-0 flex-1 truncate`.
- A disabled state appends `disabled:opacity-50`.
- Destructive rows such as Delete use the normal `text-text-primary`. Do not color them red.

### Dividers and labels

- `PopupDivider` runs edge to edge. Its `-mx-1.5` cancels the container padding. Use it only as a direct child of a `PopupContainer`.
- A section label is `template-label-xs px-2 py-1 text-text-tertiary`. Put a `PopupDivider` before every section except the first.
- A popup header row is `flex items-center justify-between px-2 py-1`. The title is `template-body-small text-text-primary`. A text action such as Clear is `template-body-small cursor-pointer text-text-tertiary hover:text-text-primary`. Put a `PopupDivider` after the header.

### Checkboxes

Use a native `input type="checkbox"` with `size-3.5 shrink-0 appearance-none rounded-[4px] border border-text-tertiary bg-surface-canvas`. When checked, it gets `checked:border-border-selected checked:bg-border-selected` and the white check SVG. The 4px radius is fixed.

## Popups

### Context menus: project, feature, action

Files: [project-browser.tsx](../app/src/app/(landing)/projects/project-browser.tsx) and [map-context-menu.tsx](../app/src/app/(map)/projects/[projectId]/map/ui/map-context-menu.tsx).

- Use `<PopupContainer role="menu" className="fixed z-50 w-48">`, rendered in a portal on `document.body`.
- Clamp the position to the viewport: `left: max(8, min(x, innerWidth - 200))` and `top: max(8, min(y, innerHeight - 88))`. The 200 is the 192px width plus an 8px margin. Change it if the width changes.
- Rows use `className={`${popupRowClassName} disabled:opacity-50`}` with `role="menuitem"`.
- The inline error is `<p role="alert" className="template-body-small px-2 py-1.5 text-text-tertiary">`. It matches the row height.
- Measured: 192px wide, 28px rows, 0 gap.

### Status picker

File: [action-status.tsx](../app/src/app/(map)/projects/[projectId]/map/ui/action-status.tsx). This popup is a keyboard listbox that keeps its own container classes and does not use `PopupContainer`.

- The container is `fixed z-50 w-[220px] rounded-[12px] border-[0.75px] border-border-map bg-surface-canvas p-1.5 shadow-lg outline-none`.
- It appears instantly. Do not add an open animation, opacity or scale transition, or `data-entered` state.
- A row is `flex w-full cursor-pointer items-center gap-2 rounded-[8px] border-0 px-2 py-1.5 text-left`. The highlighted row adds `bg-surface-translucent-placeholder-2`, and other rows add `bg-transparent`. Mouse hover and the arrow keys both set the highlight, so do not add a separate `hover:` fill.
- The label is `template-body-medium min-w-0 flex-1 text-text-primary`, followed by a 16px check and the shortcut key.
- Measured: 220px wide, 32px rows.

### Filter dropdown

File: [action-command.tsx](../app/src/app/(map)/projects/[projectId]/map/ui/action-command.tsx).

- Use `<PopupContainer role="dialog" aria-label="Filter actions by feature" className="absolute right-0 top-full z-30 mt-1 w-56 max-w-[80vw] overflow-hidden">`.
- Top to bottom:
  1. A header with "Filter" and Clear. Clear resets the feature filter and the status filter.
  2. A divider.
  3. The "Status" label and one row per `ACTION_STATUSES` entry.
  4. A divider.
  5. The "Features" label and one row per feature.
- A row is a `<label>` with `${popupRowClassName} flex min-w-0 items-center gap-2 overflow-hidden`, then the checkbox, then `<span className="min-w-0 flex-1 truncate">`.
- The automatic feature shows a pill, `template-label-xs shrink-0 rounded-[4px] bg-surface-selected px-1.5 py-0.5 text-border-selected`. `shrink-0` keeps it whole when the name truncates.
- The dropdown never scrolls sideways. Only the Features list scrolls, with `max-h-64 overflow-y-auto overflow-x-hidden`, because a project can hold many features.
- The badge and the trigger's `aria-label` count feature and status filters together.

### Role menu

File: [share-dialog.tsx](../app/src/app/components/header/share-dialog.tsx).

- Use `<PopupContainer role="menu" className="absolute top-[calc(100%+4px)] right-0 z-10 min-w-32 text-text-primary">`.
- A row is `template-body-small relative block w-full cursor-pointer rounded-[5px] px-2 py-1.5 text-left text-text-primary outline-none hover:bg-border-selected hover:text-white focus-visible:bg-border-selected focus-visible:text-white`.
- Only the selected row shows the check, positioned absolutely so it never changes the row height: `<span className="pointer-events-none absolute top-1/2 right-2 flex size-[18px] -translate-y-1/2">` around an 18px `bg-current` mask of `/icons/map/check.svg`. The check follows the text color, so it turns white on hover.
- The selected row gets no fill and no outline. Only the check marks it.
- Measured: 28px rows. Hover is `rgb(13, 153, 255)` with white text.

### Resources panels

File: [resources-library.tsx](../app/src/app/(map)/projects/[projectId]/map/ui/resources-library.tsx). The library and the create form are two side-by-side `PopupContainer` dialogs with `className="fixed z-50 flex w-[280px] flex-col overflow-hidden"`.

- The header is `flex h-8 shrink-0 items-center justify-between px-1`, with no bottom border. The title is `template-body-small min-w-0 flex-1 truncate px-2 text-text-primary`. Icon buttons sit in `flex items-center gap-0.5`.
- Put a `PopupDivider` after each header and after the search bar. Do not use `border-b`.
- The search bar is `flex h-8 shrink-0 items-center gap-2 px-3`.
- The list is `flex max-h-64 min-h-[120px] flex-col gap-0.5 overflow-y-auto px-0 py-2`. With `px-0`, the row hover fill spans the full inner width.
- A row is `flex w-full cursor-pointer items-center gap-1 rounded-[4px] px-[6.2px] py-0.5 text-left transition-colors hover:bg-surface-translucent-placeholder-2`, with a 24px icon box holding the 14px paperclip and the `template-body-small min-w-0 flex-1 truncate` title. The row corner radius is 4px.
  - Do not round `px-[6.2px]`. It lines the paperclip glyph up with the title text to within 0.1px.
- The form is `flex flex-col gap-2 px-3 py-3`. The Link and Name fields and the Create resource button use `rounded-[4px]`.

## Deviations

These differ from the shared rules on purpose:

- **Status picker:** 8px row radius, `template-body-medium` labels, and a highlight state instead of `hover:`. It is a keyboard listbox.
- **Role menu:** blue hover and focus with white text, and the selected row marked only by a check.
- **Resources rows:** 4px radius, `px-[6.2px] py-0.5`, and `gap-0.5` between rows. They are a scrolling list with icons, not a command menu.

No covered popup deviates on shadow. All of them use `shadow-lg`.

## Excluded

- **Header nav menu** (`ProjectNav` in [map-top-bar.tsx](../app/src/app/(map)/projects/[projectId]/map/ui/map-top-bar.tsx)) is intentionally excluded. It keeps its own container, row, typography, spacing, and shadow. Do not apply these rules or the shared components to it.

## Checklist

Before merging a popup change:

- [ ] Use `PopupContainer`, or `popupClassName` if it cannot be a `div`, and pass no padding, radius, border, or shadow overrides.
- [ ] Rows are 28px (`py-1.5` with 16px text) unless listed under Deviations.
- [ ] Rows sit flush with no gap unless listed under Deviations.
- [ ] Dividers use `PopupDivider`, not `border-b` on sections.
- [ ] Long text truncates and the popup does not grow wider than its width class.
- [ ] Keyboard focus is visible on every row.
- [ ] Roles and labels are unchanged (`menu`/`menuitem`, `listbox`/`option`, `dialog`), so the e2e selectors still match.
