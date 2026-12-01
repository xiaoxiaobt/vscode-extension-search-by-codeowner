# Accessibility Improvements Plan

## Goal Description

Improve the accessibility of the **Search by Code Owner** webview UI to a solid, pragmatic baseline (aligned with **WCAG 2.2 AA** and **WAI-ARIA 1.2** Authoring Practices) without over-engineering or altering the visual design.

All custom UI lives in the sidebar webview (`src/searchProvider.ts`, `media/main.js`, and `media/vscode.css`); native VS Code notifications (`showInformationMessage` / `showWarningMessage` / `showErrorMessage`) are already handled by VS Code.

### Key Issues Identified
1. **Missing landmarks & skipped heading level**: The webview lacks a `<main>` landmark and uses `<h3>` without an `<h1>` or `<h2>`.
2. **Inaccessible custom combobox**: `#codeOwnerInput` and `#codeOwnerDropdown` lack `role="combobox"`, `role="listbox"`, `role="option"`, `aria-expanded`, `aria-controls`, `aria-selected`, and `aria-activedescendant`.
3. **Unlabeled icon-only toggle button**: `#dropdownToggle` only has a `title` attribute and literal `▼` character, which screen readers announce inconsistently instead of a proper `aria-label`.
4. **Missing `type="button"` & action context**: Buttons lack explicit `type="button"`, and clickable owner badges only announce the raw owner string rather than their filter action.
5. **No live announcements**: Dynamic state changes (e.g., "No owners found", validation errors) are not announced to assistive technologies.
6. **Reduced motion**: CSS transitions/animations do not respect `prefers-reduced-motion: reduce`.

---

## Proposed Changes

### 1. Webview HTML Template (`src/searchProvider.ts`)
- Replace `<div class="search-container">` with `<main class="search-container">` to provide a primary landmark.
- Change `<h3>Code Owner File Filters</h3>` to `<h1>Code Owner File Filters</h1>` for a valid heading hierarchy.
- Add `role="region"` and `aria-labelledby="activeFileLabel"` to `#activeFileDisplay`, and `id="activeFileLabel"` to `.file-label`.
- Add WAI-ARIA combobox attributes to `#codeOwnerInput`:
  - `role="combobox"`, `aria-autocomplete="list"`, `aria-expanded="false"`, `aria-controls="codeOwnerDropdown"`.
- Update `#dropdownToggle`:
  - Add `type="button"`, `aria-label="Show all code owners"`, `aria-expanded="false"`, `aria-controls="codeOwnerDropdown"`.
  - Wrap `▼` in `<span aria-hidden="true">▼</span>`.
- Add `role="listbox"` and `aria-label="Code owners"` to `#codeOwnerDropdown`.
- Add `aria-hidden="true"` to the decorative `<span class="toggle-slider"></span>`.
- Add `type="button"` to `#searchByOwnerBtn` and `#reloadCodeOwners`.
- Add `<div id="statusLiveRegion" class="sr-only" aria-live="polite"></div>` for screen-reader status/error announcements.

### 2. Webview Client Script (`media/main.js`)
- **Combobox expanded state (`showDropdown` / `hideDropdown`)**:
  - Set `aria-expanded="true"` on `codeOwnerInput` and `dropdownToggle` when opening; set `"false"` and remove `aria-activedescendant` from `codeOwnerInput` when closing.
- **Listbox options (`updateDropdown` / `renderOwnerDropdownItem`)**:
  - Add `role="option"`, unique `id="codeOwnerOption-${index}"`, and `aria-selected="false"` to selectable `.dropdown-item` elements.
  - Add `aria-label` on team items so screen readers announce the canonical `@org/team` name.
  - Keep empty/loading states (`"No owners found"`, `"Loading…"`) without `role="option"` and announce `"No owners found"` via `#statusLiveRegion`.
- **Keyboard navigation (`navigateDropdown`)**:
  - Update `aria-selected="true"` on the active option (and `"false"` on the previous one) and set `aria-activedescendant` on `codeOwnerInput`.
- **Clickable owner badges (`updateActiveFileInfo`)**:
  - Render `<button type="button" ... aria-label="Apply filter for ...">`.
- **Status announcements (`showError`)**:
  - Announce validation/error messages via `#statusLiveRegion` in addition to `console.error`.

### 3. Webview Styles (`media/vscode.css`)
- Update `.main-action h3` selector to `.main-action h1`.
- Add a `.sr-only` utility class for `#statusLiveRegion`.
- Add `@media (prefers-reduced-motion: reduce)` to disable transitions/animations.

---

## Verification Plan
1. Run `pnpm run pretest && pnpm test` to verify compilation, linting, and unit tests.
2. Manually verify keyboard navigation (`Tab`, `ArrowUp`/`ArrowDown`, `Enter`, `Escape`) and visual parity in the VS Code Extension Development Host.
