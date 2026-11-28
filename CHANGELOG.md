# Changelog

## Fork changes

This repository is a modified fork of
[Nodedr OrderRestro](https://github.com/Raktim94/nodedr-restaurant-pos).
AGPL-3.0 §5(a) requires a modified version to carry prominent notices that
files were changed, with the date of each change. That is what this file is.

Upstream history is preserved unchanged in `git log`; the entries below are
the fork's own commits. Upstream itself keeps no changelog, so the fork's
record starts here.

### 2026-11-27

**Tax: German VAT end-to-end**

- `packages/types/src/tax.ts` — `EU_VAT` example rates corrected to the German
  reality (7 % reduced / 19 % standard, previously "10 % Germany"), and a
  `defaultRate` field added per regime so new menu items no longer default to
  the Indian 5 % GST rate.
- `apps/web/components/menu/add-item-dialog.tsx`,
  `apps/web/components/inventory/voucher-add-item-dialog.tsx` — the tax-rate
  default and placeholder follow the branch's tax regime.
- `apps/backend/src/modules/inventory/invoice-text.ts` — the supplier-invoice
  parser now recognises EU VAT IDs (German USt-IdNr. with check-digit
  validation), euro amounts in `1.234,56` format, and the `USt.` / `MwSt.` /
  `VAT` / `IVA` tax labels. Previously GSTIN / INR / CGST-SGST only.
- `apps/web/components/inventory/create-invoice-dialog.tsx`,
  `apps/web/hooks/use-inventory.ts` — the parsed invoice carries `vatId`,
  `vatIdValid` and a currency of `INR` or `EUR`.
- `apps/backend/src/ai/prompts/system-guide.prompt.ts`,
  `apps/web/components/marketing/features.tsx` — documentation wording covers
  VAT alongside GST.

**Fiscalisation: KassenSichV (Germany)**

- `apps/backend/src/modules/fiskaltrust-de/` — new module (service, controller,
  module, constants, 14 specs). Signs receipts through fiskaltrust.Middleware,
  either BYODC (`POST /json/v1/sign` on the LAN) or fiskaltrust Cloud
  (`POST /v2/sign`). German case values are taken from the published tables
  (v=0, `0x4445_…`), not copied from the Greek module (v=2, `0x4752_…`).
- `apps/backend/prisma/schema.prisma` — `FtReceipt` model plus
  `FtReceiptStatus` and `FtReceiptDocumentType` enums.
- `apps/backend/src/modules/orders/orders.service.ts` — the fiscal row is
  written inside the checkout transaction (sale) and inside the refund
  transaction (correction), so neither can commit without it.
- Gated on `country === 'DE'`, not on the environment flag alone: the existing
  Greek module fiscalises every branch once enabled, which would sign a German
  branch with Greek rules.

### 2026-11-28

**Missed database migration for `MyDataReceipt` (CI fix)**

- `apps/backend/prisma/migrations/20261126170000_mydata_receipt_base_table/` —
  the `MyDataReceipt` table was defined in `schema.prisma` but no migration
  ever created it. The later migration `20261126180000` ALTERs that table, so a
  database built from the migrations alone failed with
  `ERROR: relation "MyDataReceipt" does not exist` (SQLSTATE 42P01). This broke
  the CI job at the "Prisma client + migrations + seed" step. The missing base
  migration was reconstructed from the model as it stood before the ALTER and
  is written idempotently (`IF NOT EXISTS`), so a database previously built with
  `prisma db push` is unaffected.
  Verified: all 80 migrations replay cleanly against an empty Postgres 16, and
  all 128 schema models now have a table.

**Fork identity (AGPL-3.0 §13 and upstream trademark policy)**

- `apps/web/lib/fork.ts` — new central constant holding the fork's name, its
  source URL and its issue tracker.
- `apps/web/app/(dashboard)/settings/page.tsx` — the §13 source offer now
  points at this fork's repository. It previously pointed at upstream, which
  does not contain the modifications this build ships, so the offer was wrong.
- `apps/web/app/docs/api/page.tsx`, `apps/web/app/docs/compliance-india/page.tsx`,
  `apps/web/app/docs/accessibility/page.tsx` — repository links follow the fork.
- `apps/web/components/layout/logo.tsx`, `brand-footer.tsx`,
  `apps/web/components/layout/app-shell.tsx` — the fallback product name and the
  footer credit use the fork's own name instead of the upstream mark.
- `apps/web/public/logo.png`, `apps/web/public/brand-lockup.png` — replaced with
  a fork-owned mark, as the trademark policy requires ("give a fork its own name
  and its own logo").

**German UI language (guest side complete, backoffice not yet translated)**

- `apps/web/lib/i18n/dictionaries/de.json` — new German dictionary, 110 keys,
  same key set as `en.json` (verified 110/110, no missing or extra keys). Every
  key is actually translated; nothing falls back to the English string.
- `apps/web/lib/i18n/locales.ts` — `de` registered in `LOCALES` and
  `LOCALE_LABELS` ("Deutsch"), so the staff-side language switcher offers it.
- `apps/web/lib/i18n/context.tsx` — `de.json` added to `DICTIONARIES`.
- `apps/web/app/kiosk/[token]/page.tsx` — the kiosk is pinned to `de` instead of
  `es`. `apps/web/components/kiosk/kiosk-header.tsx` — `LOCALES_SHOWN` is now
  `["de", "en", "es"]`, so a guest can still switch to English or Spanish.
- `apps/web/components/kiosk/kiosk-app.tsx` — currency formatting uses `de-DE`
  for German, so amounts render as `12,50 €` instead of keeping the Spanish or
  English grouping.
- `apps/web/app/kiosk/[token]/layout.tsx`,
  `apps/web/app/kiosk/[token]/manifest.webmanifest/route.ts` — the kiosk title,
  PWA name and manifest `lang` were still Spanish (`Autopedido`, `lang: "es"`);
  now German (`Selbstbedienung`, `lang: "de"`).
- Scope: QR guest page and kiosk are fully German. The staff backoffice is only
  German where translation keys already existed (sidebar navigation, plus the
  handful of dialogs/screens wired to `t()`); roughly 1,000 UI strings across
  ~177 files are still hardcoded English and need extraction before the
  backoffice can be called German.
- Verified: `tsc --noEmit` clean, `next build` succeeds, web test suite 76/76
  pass, and `/kiosk/<token>` server-renders "Hier bestellen" / `<title>Selbstbedienung</title>`
  with manifest `lang: "de"`. The language switcher's `de` entry was confirmed in
  the built client bundle; no browser could be driven to click it (localhost
  navigation is blocked by policy on this host).

**German UI language: kitchen display (KDS) fully translated**

- `apps/web/lib/i18n/dictionaries/{en,es,de}.json` — 114 new keys (110 → 224,
  identical key set in all three). Covers the KDS screen, ticket actions, reject
  and decline dialogs with their reason presets, priority/print/buzzer actions,
  live-status and sound toggles, the performance widget, order-type names and
  the shared query-error wording.
- `apps/web/components/kds/*` — all four components plus the KDS page now read
  every label through `t()`. Status column headings, next-step button labels and
  the reject reasons are key maps instead of English literals, so a single
  dictionary entry changes the wording.
- `apps/web/lib/i18n/locales.ts` — `LOCALE_INTL_TAGS` maps a locale to its
  BCP-47 tag, so `Intl` formatting (the "tickets from HH:MM" timestamp) follows
  the UI language instead of the browser default.
- `apps/web/components/ui/query-error.tsx` — `QueryError` now takes an i18n key
  and translates it itself, and `describeLoadError` takes the translate
  function. This kept the change to 14 call sites down to a one-token swap per
  site (no hook had to be threaded into any of them).
- `apps/web/components/orders/reason-dialog.tsx`,
  `apps/web/components/contact-details-dialog.tsx` — the two dialogs the KDS
  opens are translated too, so no English leaks through a modal. `ReasonDialog`
  now defaults `keepLabel` from the dictionary instead of an English literal.
- German case correctness: the query-error frames are written twice on purpose
  (`Der Server konnte {what} nicht laden` / `Ihre Rolle darf {what} nicht
  sehen`), and the `what.*` nouns are accusative (`diese Bestellung`, `diesen
  Kunden`, `den Sync-Status`), because German needs a different case than the
  English "loading {what}" frame.
- `fr.json` deliberately untouched: it is 39/224 keys (was 39/110 before this
  change) and already falls back to English. French was incomplete before this
  work and adding half-translated KDS keys would not have made it usable.
- Verified: `tsc --noEmit` clean, `next build` succeeds, web tests 76/76. The
  German KDS strings ("Küchendisplay", "Alle Stationen", "In Zubereitung",
  "Als fertig markieren", "Nicht vorrätig") were confirmed present in the built
  client bundle.
- Still English: the rest of the backoffice (POS, orders list, tables, inventory,
  settings, accounting, team). Roughly 1,900 strings across ~176 files remain;
  the shared `QueryError` and `ReasonDialog` are done, so those screens only need
  their own literals extracted.
**German UI language: point of sale (POS) fully translated**

- `apps/web/lib/i18n/dictionaries/{en,es,de}.json` — 223 new keys (224 → 447,
  identical key set in all three). Covers the POS page, cart panel, product grid,
  table picker, modifier picker, payment-method buttons, customer and saved-
  address pickers, bill-share and online-payment panels, and the whole checkout
  panel including the settlement summary.
- `apps/web/components/pos/*` — all ten POS components now read every label
  through `t()`. Kitchen-status columns, table-status labels and payment-method
  names are key maps; `UPI` stays a brand name in every language.
- Fixed a variable shadow that the translation exposed: `pos/page.tsx` declared
  `const t = tables.find(...)` and would have shadowed the translate function.
  Renamed to `tb`; `BillSummary` now calls the hook before its early return so
  the hook order stays stable.
- German terminology follows the KDS work: `Tisch`, `Rechnung`, `Wechselgeld`,
  `Offener Betrag`, `Zahlung abschließen`, `Zum Mitnehmen / Vor Ort / Lieferung`.
- Verified: `tsc --noEmit` clean, `next build` succeeds, web tests 76/76, and all
  279 keys used by the POS and KDS code resolve in both `en.json` and `de.json`
  (no key can silently fall back). German POS strings confirmed in the built
  client bundle.
- Still English: orders list, tables page, inventory, settings, accounting,
  team, reports, customers. ~1,700 strings across ~166 files remain.
**German UI language: tables (floor plan, waitlist, guest codes) translated**

- `apps/web/lib/i18n/dictionaries/{en,es,de}.json` — 173 new keys (447 → 620,
  identical key set in all three). Covers the tables page, both tile variants,
  the requests bar, layouts bar, elapsed timer, bill/merge/QR dialogs, both
  floor dialogs, bulk create and bulk edit dialogs, the waitlist panel and the
  guest ordering codes panel.
- `apps/web/components/tables/*` and `app/(dashboard)/tables/page.tsx` — every
  label goes through `t()`. `SHAPE_LABEL` in `bulk-tables-dialogs.tsx` became
  `SHAPE_LABEL_KEY`; it was only read inside that file, so renaming it was safe.
- `guest-codes-panel.tsx` now defines the `localeTag` it passes to
  `toLocaleTimeString` (the opening/closing time follows the UI language).
- Three variable shadows the translation exposed, all caught by `tsc` or by the
  `.map((t) => ...)` pattern: `tables/page.tsx` (`existing={...map((t) => t.number)}`),
  `bulk-tables-dialogs.tsx` (`tables.map((t) => t.id)`) and
  `merge-table-dialog.tsx` (`otherOccupiedTables.map((t) => ...)`). Each shadowed
  the translate function; renamed to `tb`. The merge-dialog one was a real type
  error that `tsc --noEmit` reported before this was committed.
- Verified: `tsc --noEmit` clean, `next build` succeeds, web tests 76/76, and all
  170 keys used by the tables code resolve in both `en.json` and `de.json`.
  German tables strings confirmed in the built client bundle.
- Still English: orders, inventory, settings, accounting, team, reports,
  customers, marketing, and the remaining sub-pages.
**German UI language: orders (list, detail, cancel, refund) translated**

- `apps/web/lib/i18n/dictionaries/{en,es,de}.json` — 139 new keys (620 → 759,
  identical key set in all three; net +139 because the "add another round"
  sentence was split into before/after keys instead of one string that had to
  be cut at a substring). Covers the orders list, its tabs and filter chips, the
  order detail dialog, cancel/decline dialogs with their reason presets, the
  admin delete dialog, the scan/search input, delivery-where, edit-bill and the
  refund dialog.
- `apps/web/components/orders/*` and `app/(dashboard)/orders/page.tsx` — every
  label goes through `t()`. `TABS` and `FILTERS` now carry `labelKey` instead of
  a literal label, and `timeAgo` takes the translate function so "2h ago"
  becomes "vor 2 Std.".
- `components/orders/channel-badges.tsx` — `ORDER_TYPE_LABEL` became
  `ORDER_TYPE_KEY` and `TypeBadge` translates it; it had no other consumers, so
  the rename is safe. `ChannelBadge` follows the same key map.
- Four more shadows of the translate function, renamed to `tb` / `tabParam`
  before they could break the build: `orders/page.tsx` (`const t = params.get`)
  and its `TABS.map((t) => ...)`, and `edit-bill-dialog.tsx`
  (`freeTables.filter((t) => ...)` and `.map((t) => ...)`). These are the same
  pattern that produced one real type error in the tables commit.
- Verified: `tsc --noEmit` clean, `next build` succeeds, web tests 76/76, and all
  136 keys used by the orders code resolve in `en.json`, `es.json` and `de.json`.
  German orders strings confirmed in the built client bundle.
- Still English: inventory, settings, accounting, team, reports, customers,
  marketing, delivery, customer display and the remaining sub-pages.
**German UI language: dashboard translated**

- `apps/web/lib/i18n/dictionaries/{en,es,de}.json` — 71 new keys (759 → 830,
  identical key set in all three). Covers the greeting and live/offline status,
  all stat cards and their aria labels, both trend charts and their empty
  states, the tables/kitchen/recent/channels cards, the pending-orders banner,
  quick actions and the customize panel.
- `app/(dashboard)/dashboard/page.tsx`, `components/dashboard/*` — every label
  through `t()`. Dates and chart axes use the locale tag, so "Last 7 days" and
  the day labels follow the UI language instead of staying en-IN.
- `hooks/use-dashboard.ts` — `WIDGET_LABELS` deleted: it had no consumer left
  once the customize panel read `dash.widget.*` keys. The widget ids stay as
  the key suffix, so a missing translation falls back to the id rather than to
  a stale English string.
- Verified: `tsc --noEmit` clean, `next build` succeeds, web tests 76/76, all 60
  keys used by the dashboard code resolve in en/es/de. German dashboard strings
  confirmed in the built client bundle.
- Verified: `tsc --noEmit` clean, `next build` succeeds, web tests 76/76, all 60
  keys used by the dashboard code resolve in en/es/de. German dashboard strings
  confirmed in the built client bundle.

**German UI language: customers translated**

- `apps/web/lib/i18n/dictionaries/{en,es,de}.json` — 86 new keys (830 → 916,
  identical key set in all three). Covers the customers list, the add and edit
  dialogs, the pay-due dialog, the rewards card (including the four reward-reason
  labels) and the whole delivery-addresses card with its address dialog.
- `app/(dashboard)/customers/page.tsx`, `components/customers/*` — every label
  through `t()`. `REASON` in `rewards-card.tsx` became `REASON_KEY`; it was only
  read inside that file.
- Verified: `tsc --noEmit` clean, `next build` succeeds, web tests 76/76, all 83
  keys used by the customers code resolve in en/es/de. German customers strings
  confirmed in the built client bundle.
- Verified: `tsc --noEmit` clean, `next build` succeeds, web tests 76/76, all 83
  keys used by the customers code resolve in en/es/de. German customers strings
  confirmed in the built client bundle.

**German UI language: menu (items, categories, options, stock tracking) translated**

- `apps/web/lib/i18n/dictionaries/{en,es,de}.json` — 156 new keys (916 → 1072,
  identical key set in all three; net +156 includes removing two keys that were
  replaced by cleaner ones). Covers the menu list and its table, the category
  and item dialogs, bulk pricing, combo components, the option-group editor
  with all its validation messages, and the stock-tracking section.
- `app/(dashboard)/menu/page.tsx`, `components/menu/*` — every label through
  `t()`. `MODES` in `stock-tracking-section.tsx` and `CHOOSE_LABEL` in
  `item-options-editor.tsx` became key maps.
- `item-options-editor.tsx` — `problemWithDrafts` is a pure function outside a
  component, so it now takes the translate function as a second argument and
  returns localised validation text. Both call sites (`add-item-dialog`,
  `edit-item-dialog`) pass `t`.
- Option presets ("Size", "Extras", "Extra cheese") are now built inside the
  component so the pre-filled names are translated, not hardcoded English.
- Fixed a real `tsc` error: `ComboComponentsDialog` called `t()` without a
  `useI18n()` in its own scope (the hook was only in the inner row editor).
- Verified: `tsc --noEmit` clean, `next build` succeeds, web tests 76/76, all
  148 keys used by the menu code resolve in en/es/de. German menu strings
  confirmed in the built client bundle.
- Verified: `tsc --noEmit` clean, `next build` succeeds, web tests 76/76, all
  148 keys used by the menu code resolve in en/es/de. German menu strings
  confirmed in the built client bundle.

**German UI language: settings landing page translated**

- `apps/web/lib/i18n/dictionaries/{en,es,de}.json` — 76 new keys (1072 → 1148,
  identical key set in all three). Covers the settings shell, the online-orders
  and notifications cards, the whole restaurant form (logo, loyalty, referral,
  website pricing, online minimum, discount cap, UPI) and the branch form
  (address, tax regime and mode).
- `apps/web/app/(dashboard)/settings/page.tsx` — every label through `t()`.
- The website-price preview was a template literal computing one sentence; it
  now computes the number first and renders one `set.rest.pricePreview` string,
  so German word order and the currency placement stay correct.
- Verified: `tsc --noEmit` clean, `next build` succeeds, web tests 76/76, all 75
  keys used by the settings page resolve in en/es/de. German settings strings
  confirmed in the built client bundle. The one remaining literal is the UPI
  placeholder `yourshop@okbank`, which is an example value, not UI copy.
- Verified: `tsc --noEmit` clean, `next build` succeeds, web tests 76/76, all 75
  keys used by the settings page resolve in en/es/de. German settings strings
  confirmed in the built client bundle. The one remaining literal is the UPI
  placeholder `yourshop@okbank`, which is an example value, not UI copy.

**German UI language: inventory landing page, tabs and item dialogs**

- `apps/web/lib/i18n/dictionaries/{en,es,de}.json` — 106 new keys (1148 → 1254,
  identical key set in all three). Covers the inventory list, its "today" tiles
  and filters, the section tabs, the adjust-stock dialog and the add-item form.
- `apps/web/lib/restaurant-stock.ts` — added `STOCK_CATEGORY_KEYS` and
  `STORAGE_AREA_KEYS`. These translate for display only: the stored value stays
  English because filters, grouping and the API compare against it. An
  owner-typed category that is not in the map is shown exactly as typed.
- `app/(dashboard)/inventory/page.tsx`, `components/inventory/inventory-tabs.tsx`,
  `adjust-stock-dialog.tsx`, `add-ingredient-dialog.tsx` — every label through
  `t()`. The tabs' `TABS` array became `labelKey`.
- Renamed one more `t` shadow: the "today" tile list used `.map((t) => ...)`,
  which would have collided with the translate function once that component
  started using it.
- Verified: `tsc --noEmit` clean, `next build` succeeds, web tests 76/76, all 93
  keys used by these files resolve in en/es/de. German inventory strings
  confirmed in the built client bundle.
- Still English: the remaining inventory screens (journal, stock journal
  voucher, recipes, production, procurement, waste, transfers, yield analysis,
  suppliers, purchase orders, shopping list, stock take, areas, stock report,
  movements) — roughly 600 strings — plus settings sub-pages, accounting, team,
  reports, marketing, delivery and docs.
**German UI language: inventory sub-page headers unified**

- `apps/web/components/inventory/inventory-heading.tsx` — new shared heading.
  Eleven inventory sub-pages (areas, journal, procurement, purchase-orders,
  recipes, shopping-list, stock-report, stock-take, suppliers, transfers, waste)
  each duplicated the same `<h1>Inventory</h1>` + subtitle block. It is now one
  component that translates both strings, and Transfers passes
  `subtitleKey="stock.subtitleTransfers"` for its own wording.
- `apps/web/lib/i18n/dictionaries/{en,es,de}.json` — 1 new key
  (`stock.subtitleTransfers`; 1254 → 1255), identical key set in all three.
- Verified: `tsc --noEmit` clean, `next build` succeeds, web tests 76/76.
- Still English inside those pages: their own filter bars, tables and dialogs —
  ~181 strings across the eleven files, largest are waste (28), procurement
  (25) and areas (23) — plus the rest of inventory, settings sub-pages,
  accounting, team, reports, marketing, delivery and docs.
- Still English inside those pages: their own filter bars, tables and dialogs —
  ~181 strings across the eleven files, largest are waste (28), procurement
  (25) and areas (23) — plus the rest of inventory, settings sub-pages,
  accounting, team, reports, marketing, delivery and docs.

**German UI language: food-waste page and dialog translated**

- `apps/web/lib/i18n/dictionaries/{en,es,de}.json` — 72 new keys (1255 → 1327,
  identical key set in all three). Covers the shared filter/table vocabulary
  (from/to/item/reason/shift/type/status/quantity/export), the shift names, the
  nine waste reasons, the waste summary cards and the log-waste dialog.
- `components/inventory/log-waste-dialog.tsx` — `WASTE_REASONS` now carries
  `labelKey` instead of a hardcoded `label`; the stored enum value is unchanged,
  so the API and stored rows are unaffected. Added `wasteReasonLabel(value, t)`
  so the three other readers share one fallback-to-raw-value rule instead of
  duplicating a lookup each.
- Because `WASTE_REASONS` is imported by `journal-list.tsx` and
  `journal-entry-form.tsx`, dropping `.label` broke six call sites. `tsc`
  caught all six; each now goes through `wasteReasonLabel` (or `t(labelKey)` in
  the option list), and both files got the `useI18n()` hook they lacked.
- `app/(dashboard)/inventory/waste/page.tsx` — filters, summary, table headers,
  status badges, review buttons and empty state translated; `STATUS` became
  `STATUS_KEY`.
- Verified: `tsc --noEmit` clean, `next build` succeeds, web tests 76/76, all 55
  keys used by these four files resolve in en/es/de. German waste strings
  confirmed in the built client bundle.
- Still English: the other inventory screens (journal list/detail, stock journal
  voucher, recipes, production, procurement, transfers, yield analysis,
  suppliers, purchase orders, shopping list, stock take, areas, stock report,
  movements) — roughly 460 strings — plus settings sub-pages, accounting, team,
  reports, marketing, delivery and docs.
- Still English: the other inventory screens (journal list/detail, stock journal
  voucher, recipes, production, procurement, transfers, yield analysis,
  suppliers, purchase orders, shopping list, stock take, areas, stock report,
  movements) — roughly 460 strings — plus settings sub-pages, accounting, team,
  reports, marketing, delivery and docs.

**German UI language: reservations and reports translated**

- `apps/web/lib/i18n/dictionaries/{en,es,de}.json` — 26 new keys (1327 → 1353,
  identical key set in all three). Reservations: title, channel filters, guest
  count, accept/reject, the six status names and the empty state. Reports:
  title, subtitle, date labels, print, the "from to" range line, load error and
  empty state.
- `app/(dashboard)/reservations/page.tsx` — `STATUS_FLOW` keeps the enum order
  while a new `STATUS_KEY` map supplies the translated names, so the dropdown
  still advances through the real statuses. The booking time now formats with
  the UI locale instead of the browser default.
- `app/(dashboard)/reports/page.tsx` — labels translated. Report titles and
  column headings come from the API catalog and are not in this change.
- Verified: `tsc --noEmit` clean, `next build` succeeds, web tests 76/76, all 27
  keys used by these two pages resolve in en/es/de. German strings confirmed in
  the built client bundle.
- Still English: team/payroll, accounting, marketing, docs, the remaining
  inventory screens and settings sub-pages.
- Still English: team/payroll, accounting, marketing, docs, the remaining
  inventory screens and settings sub-pages.

**German UI language: team page (schedule, leave, payroll, performance)**

- `apps/web/lib/i18n/dictionaries/{en,es,de}.json` — 61 new keys (1353 → 1414,
  identical key set in all three). Covers the four tabs, the shift form, leave
  approval, the whole payroll run table with its column headers, pay rates, and
  the performance table.
- `app/(dashboard)/team/page.tsx` — every label through `t()`. `TABS` keeps its
  enum order with a `TAB_KEY` map beside it, so tab switching still works while
  the labels are translated. Leave status falls back through an explicit
  approved/rejected/pending branch instead of printing the raw enum.
- `errMsg` is a module-level helper with no hook access, so it now takes the
  translate function; all seven call sites pass `t`.
- Fixed two more `t` shadows in `TeamView`: `const t = params.get("tab")` and
  `TABS.map((t) => ...)`; renamed to `tabParam` / `tabKey`.
- Verified: `tsc --noEmit` clean, `next build` succeeds, web tests 76/76, all 61
  keys used by the team page resolve in en/es/de. German strings confirmed in
  the built client bundle.
- Still English: accounting, marketing, docs, the remaining inventory screens,
  settings sub-pages and the payroll dialogs in `components/team/`.
- Still English: the other settings sub-pages (payment gateways, verifactu,
  backup, integrations, staff, roles, security, sync, updates, webhooks,
  api-keys, audit-log, buzzers, customer-screen), inventory (767 strings),
  accounting, team, reports, marketing, delivery and docs.
- Still English: inventory (767 strings), settings (471), accounting, team,
  reports, marketing, delivery, docs and the remaining sub-pages.
- Still English: inventory, settings, accounting, team, reports, marketing,
  delivery, customer display and the remaining sub-pages.
- Still English: inventory, settings, accounting, team, reports, customers,
  marketing, delivery, customer display and the remaining sub-pages.





## Unchanged from upstream

- `LICENSE` — the AGPL-3.0 text is byte-identical to the canonical version from
  gnu.org; only the upstream copyright header at the top is kept, as required.
- `NOTICE`, `COPYRIGHT`, `COMMERCIAL-LICENSE.md`, `TRADEMARK_POLICY.md` —
  upstream notices, kept unchanged.

## Not yet done

- DSFinV-K export (German audit data export).
- Queue-start receipt and daily-closing receipt wiring.
- Removal of the Greek myDATA module (the fork targets Germany only, but the
  module and its table are still present; the rows may hold real sandbox MARKs
  that must not be discarded without an export first).
- Upstream install URLs in `README.md`, `scripts/quickstart.sh`,
  `packaging/deb/install-linux.sh`, `casaos/` and the marketing install section
  still point at the upstream repository.
