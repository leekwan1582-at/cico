# Gunbot Quant `/strategy` UI Upgrade — Evaluation & Implementation Plan

**Reference Wireframe:** [gunbot_quant_crud_wireframes.html](file:///home/leekwan/code/cico/react_crypto_alerts/server/docs/strategy_crud/gunbot_quant_crud_wireframes.html)  
**Target Component:** [StrategyPage.jsx](file:///home/leekwan/code/cico/react_crypto_alerts/client/src/pages/StrategyPage.jsx)  
**Test Suite:** [StrategyPage.test.jsx](file:///home/leekwan/code/cico/react_crypto_alerts/client/src/tests/StrategyPage.test.jsx)  
**Design Standard:** Bootstrap 5.3 + Bootstrap Icons with adaptive `data-bs-theme` (`light` / `dark`) per `AGENTS.md` (adapting the Tailwind wireframe concepts into Bootstrap 5.3 classes rather than introducing Tailwind).

---

## 1. Evaluation: Current `StrategyPage.jsx` vs. Wireframe Spec (WF-1 to WF-4)

| Area | Wireframe Spec (`gunbot_quant_crud_wireframes.html`) | Current `StrategyPage.jsx` State | Gap / Action Required |
| :--- | :--- | :--- | :--- |
| **01 · Collection Header & Import** | Live preset counter, `+ New Strategy` CTA (with dirty guard), and `📥 Import JSON` button to parse exported Gunbot JSON files. | Has counter and `➕ New Strategy` button; no dirty guard on click and no `Import JSON`. | Add `📥 Import JSON` file trigger + schema parser (`strategy_code`, `timeframe`, `params`) and wire dirty guard to `+ New Strategy`. |
| **02 · Search, Filter Pills & Sort** | Search with clear (`✕`) button, filter pills (`All`, `★ Default`, `15m–1h`, `4h–1w`), and Sort dropdown (`Recently Modified`, `A → Z`, `Strategy Code`). | Has search input only; no clear button, no filter pills, no sort selector. | Add filter pill state (`all` \| `default` \| `intraday` \| `swing`), sort state (`recent` \| `alpha` \| `code`), and `✕` clear button. |
| **03 · Active Card & Inline Actions** | Scrollable list (`max-height`), 4px blue left border (`#2563EB`) on active item, gold `★ DEFAULT` badge, inline Clone (`📋`), Set Default (`⭐`), Edit, and Delete. | Uses Bootstrap `list-group-item` with `bg-primary-subtle`; no left accent bar, no scrollable max-height, no inline Clone button. | Add `border-start border-4 border-primary` on active card, `max-height: 540px; overflow-y: auto`, and inline `📋` Duplicate button. |
| **04 · Dynamic Mode Header & Status** | Explicit `Edit Strategy` vs `Create Single Strategy` header, live status pill (`Saved` emerald / `Unsaved Changes` amber / `New Draft` blue), plus top-right `📋 Duplicate` & `↺ Reset` buttons. | Has static `Edit Strategy #id` / `Create Single Strategy` header; no status pill and no top-right `Duplicate` / `Reset` buttons. | Use Formik's `dirty` & `resetForm` to drive the status badge (`Saved` / `Unsaved Changes` / `New Draft`) and top-right `Duplicate` + `Reset` buttons. |
| **05 · Deferred Validation & Counter** | Live character counter (`0 / 100`) on Strategy Name; validation errors shown only on blur (`touched`) or submit (`submitCount > 0`). | Uses `<ErrorMessage name="name" />` (already deferred to blur/submit), but lacks the live character counter. | Add live character counter (`{values.name.length} / 100`) aligned with the `Strategy Name` label. |
| **06 · Schema-Driven Param Grid** | Plain-English strategy summary box above parameters, `Auto-validated` badge, monospace numeric inputs preserving `step` precision. | Already renders `meta.description` and dynamic `meta.paramFields` with `step`/`min`/`max`. | Add `Auto-validated` badge in params header, `font-monospace` on numeric inputs, and clean card styling for `meta.description`. |
| **07 · Default Preset Toggle** | Gold-accented switch with helper note (`Applied automatically to new pairs`). | Has Bootstrap `.form-switch` with `⭐ Set as Default Strategy Preset`. | Add right-aligned helper caption (`Applied automatically to new pairs`). |
| **08 · Adaptive CRUD Footer** | **Edit Mode:** `💾 Save Changes` (disabled until `dirty`), `Save as New Copy`, `🧪 Test in Backtest Lab`, `📥 Export Gunbot JSON`, right-aligned `🗑️ Delete`.<br>**Create Mode:** `➕ Create Strategy`, `🧪 Test in Backtest Lab`, `📥 Export Gunbot JSON`, right-aligned `Clear Form`. | Has `Update/Create`, `Test in Backtest Lab`, `Export Gunbot JSON`. Missing `Save as New Copy`, `dirty` disable guard on Save, right-aligned `Delete` (Edit) / `Clear Form` (Create). | Refactor action footer to adapt cleanly between Edit Mode and Create Mode, keeping `Delete` / `Clear Form` right-aligned. |
| **WF-3A · Delete Safeguard Modal** | Confirmation dialog before `DELETE /api/strategy/:id`, with an explicit **amber Default Strategy Warning** if `is_default === true`. | `handleDelete` immediately calls `deleteStrategy(id)` without confirmation. | Add SweetAlert2 (or Bootstrap modal) confirmation in `handleDelete`, showing the amber Default Strategy warning when `strategy.is_default` is true. |
| **WF-3B · Unsaved Changes Guard** | Intercepts switching strategies or clicking `+ New Strategy` when `dirty === true`, offering **Stay & Keep Editing**, **Discard Changes**, or **Save & Switch**. | Switching cards or clicking `+ New Strategy` discards unsaved edits silently. | Add `confirmNavigationIfDirty(dirty, values, onProceed)` helper using SweetAlert2 3-button dialog (`Save & Switch` / `Discard Changes` / `Stay & Keep Editing`). |

---

## 2. Phased Implementation Plan

### Phase A: Master List Enhancements (Left Column)
1. **Collection Header & Import JSON**:
   - Add hidden `<input type="file" accept=".json,application/json" />` triggered by `📥 Import JSON`.
   - Parse imported Gunbot JSON (`pair` config or exported strategy preset), map `strategy_code` (fallback to `SPOT_GRID_ADVANCED` if unrecognized), `timeframe` (`15m`–`1w`), and `params`, then load into Create Mode (or prompt if dirty) with a status banner.
2. **Search Clear, Filter Pills & Sort**:
   - Add `activeFilter` state (`'all' | 'default' | 'intraday' | 'swing'`) and `sortBy` state (`'recent' | 'alpha' | 'code'`).
   - Filter rules:
     - `default`: `Boolean(st.is_default)`
     - `intraday`: `['15m', '1h'].includes(st.timeframe)`
     - `swing`: `['4h', '1d', '1w'].includes(st.timeframe)`
   - Sort rules:
     - `recent`: sort by `updated_at || created_at` descending (fallback `id` descending)
     - `alpha`: `name.localeCompare(...)`
     - `code`: `strategy_code.localeCompare(...)`
   - Add `✕` clear button inside the search input when `searchQuery.length > 0`.
3. **Active Card Highlight & Inline Duplicate**:
   - Wrap list in a scrollable container (`style={{ maxHeight: '540px', overflowY: 'auto' }}`).
   - Apply `border-start border-4 border-primary bg-primary-subtle` to the active strategy card.
   - Add an inline `📋` Duplicate button on each card to clone the strategy into Create Mode (`"{name} (Copy)"`, `is_default: false`).

### Phase B: Editor Header, Status Badge & Adaptive Footer (Right Column)
1. **Header & Status Pill**:
   - Display dynamic status badge next to the editor title:
     - `!selectedStrategy` -> `New Draft` (`text-bg-primary` / `bg-primary-subtle text-primary`)
     - `selectedStrategy && dirty` -> `Unsaved Changes` (`bg-warning-subtle text-warning-emphasis`)
     - `selectedStrategy && !dirty` -> `Saved` (`bg-success-subtle text-success`)
   - Add top-right `📋 Duplicate` (Edit Mode only) and `↺ Reset` (disabled when `!dirty`) buttons.
2. **Form Ergonomics**:
   - Add `{values.name.length} / 100` character counter next to `Strategy Name`.
   - Add `Auto-validated` badge in the Strategy Parameters box header and `font-monospace` on numeric parameter inputs.
   - Add `Applied automatically to new pairs` helper text alongside `⭐ Set as Default Strategy Preset`.
3. **Adaptive CRUD Footer**:
   - **Edit Mode**:
     - Left group: `💾 Save Changes` (disabled when `isSubmitting || !dirty`), `Save as New Copy` (creates a new preset from current form values via `POST /api/strategy`), `🧪 Test in Backtest Lab`, `📥 Export Gunbot JSON`.
     - Right group: `🗑️ Delete` (triggers Delete Safeguard).
   - **Create Mode**:
     - Left group: `➕ Create Strategy` (disabled when `isSubmitting`), `🧪 Test in Backtest Lab`, `📥 Export Gunbot JSON`.
     - Right group: `Clear Form` (`resetForm()`).

### Phase C: Safeguard Modals (WF-3A & WF-3B)
1. **WF-3A — Delete Confirmation Modal**:
   - Update `handleDelete(strategy)` to open a `Swal.fire(...)` confirmation dialog before calling `deleteStrategy(strategy.id)`.
   - Include an amber warning callout inside the modal HTML/text whenever `strategy.is_default` is `true`, explaining that deleting the default preset leaves the account without a fallback.
   - Ensure graceful fallback if `Swal.fire` is mocked or unavailable in headless tests.
2. **WF-3B — Unsaved Changes Navigation Guard**:
   - Track Formik `dirty` state and current `values`.
   - Before switching to another card (`Edit`), clicking `➕ New Strategy`, or cloning (`Duplicate`), if `dirty` is `true`, open a 3-choice `Swal.fire` modal:
     - **Confirm (`Save & Switch`)**: submits current changes (`PUT` or `POST`), then executes the pending navigation.
     - **Deny (`Discard Changes`)**: resets dirty state and executes the pending navigation.
     - **Cancel (`Stay & Keep Editing`)**: closes modal and keeps current edits intact.

### Phase D: Tests & Verification
1. **Update `client/src/tests/StrategyPage.test.jsx`**:
   - Mock `Swal.fire` (`{ isConfirmed: true }`) for delete confirmation and dirty-guard scenarios.
   - Add assertions for:
     - Filter pills (`★ Default`, `15m–1h`, `4h–1w`) & Sort dropdown.
     - Status badge transitions (`New Draft` -> `Saved` -> `Unsaved Changes`).
     - `Save Changes` disabled until dirty in Edit Mode, and `Save as New Copy` creating a duplicate via `POST`.
     - Delete confirmation modal warning for default strategies.
2. **Run Full Verification**:
   - `cd /home/leekwan/code/cico/react_crypto_alerts/client && npm run lint && npm run test:run && npm run build`
