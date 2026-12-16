# Release compatibility

- The userscript name is permanently `Balansenergie All-in`, with namespace
  `paq.balansenergie`. Never append a version to the name. Change `@version`
  and displayed/exported versions instead. Keep the stable update/download URLs.
- TenneT private settings use `be-afrr-market-settings-v1`. The userscript's
  version-independent, origin-local recovery copy uses `be_tennet_connection_v1`.
  Preserve both identifiers and migrate existing credentials automatically.
  A renamed/new script must recover the same key, environment, enabled state
  and request-planner scope. Empty defaults must never erase an existing key.
- Only the user's explicit `Sleutel wissen` action revokes a saved key. Keep the
  revisioned deletion marker so older installations cannot restore a revoked key.
- Never embed a real API key in source, releases, diagnostics, DOM events or exports.
  Userscripts recovery storage is local browser-origin storage; extension keys
  remain exclusively in the extension's private storage.
- Keep current JS, metadata, extension and visible/exported version strings
  synchronized. Earlier published release artifacts are immutable.

## Day-ahead pricing from 6.6

- Select dynamic import only for exact import quarters in `dayAheadPlans`.
  Quote presence alone is insufficient. Preserve per-quarter planning context
  in the source archive, reload cache and provisional calculation.
- Use `day_ahead_import` or, with aFRR import, `day_ahead_afrr_import` exactly
  as provided. The mixed price is indicative; do not invent a weighted price.
  From 7.6 a mixed quarter whose planned power is known is split by measured volume
  instead (maintainer's request, 8-12-2026; see "Planned quarters" under 7.6). This rule
  still applies to a mixed quarter without a known plan.
- Unknown planning or a missing planned price must not fall back to imbalance,
  an old market observation or a price carried from another quarter. Export
  remains independent; unavailable values stay null, including in the graph.
- Rebuild provisional amounts from older price models before counting them.
  Preserve raw measurements and official results; valid results-v2 day amounts
  always override a local estimate for that date.

## Version 6.6.1 — forecast planning and unavailable result months

- User authorized publication of 6.6.1, then explicitly instructed pushing the
  update despite the unavailable browser/API inspection. The public price and
  annotation JS were byte-identical on 1 November at 13:19 Netherlands time.
  Authenticated API contents could not be inspected; do not claim otherwise.
- The blue future SOC follows successive movements of the native Balans SOC p50
  dataset, anchored at the latest fresh measured Coulomb SOC. This includes the
  planning already shown by Balans without inventing dispatch API fields. It is
  a relative SOC forecast, not a new Ah integration from planned power. Actual
  measured history and the voltage-profile Coulomb counter are unchanged.
- Read only native SOC p50, even when hidden; exclude own datasets. Align samples
  with the existing ISO forecast slots and interpolate the native baseline at
  the measured timestamp. Clamp each increment at 5–100%; never carry fictitious
  reserve/debt past a clamp. Do not add PV/usage again to the native net forecast.
- Missing native baselines use the existing PV/usage fallback. Nulls/time gaps
  inside a usable p50 forecast remain gaps. Native saturation can hide dispatch
  beyond its bounds; do not claim to recover such unavailable energy volumes.
- Only HTTP 400 with API error.code=period_not_available is a neutral unprocessed
  month. Other 400/auth/429 errors stay visible, and real missing/partial data
  keep their warning. No hardcoded date or processing delay. Track errors per
  month and clear them after a successful automatic reload; official results
  always override local estimates.

## Version 6.6.2 — presentation precision and source revisions

- All-in applies to valid import/export prices regardless of a provisional
  approximation marker. DOM/canvas amounts and tooltips must use full-precision
  same-quarter API quotes, not rounded native label text. The native text/title
  must be restored when all-in is disabled; repeated refreshes must not apply
  taxes twice. A missing quote stays pending, never a guessed all-in amount.
- Forecast sample counts alone do not establish time alignment. Validate native
  timestamps/labels against the forecast slots; reject explicit mismatches and
  clear old own datasets when the grid is not usable. Clock-only labels cannot
  prove an absolute date: validate the whole clock sequence and preserve this
  limitation rather than claiming absolute-date verification from HH:mm alone.
- Explicit unknown planning windows and withdrawn day-ahead quotes must update
  affected archived quarters and the status of provisional day amounts. A
  network failure alone must not erase a valid archived result. Preserve raw
  meter data and valid partial results; official results remain authoritative.

## Version 6.5 — scroll preservation, reported 27 October 2026

- Background refreshes must preserve the user's scroll position with the TenneT
  chart both expanded and collapsed. The reported symptom was a jump back toward
  this panel within approximately five seconds after scrolling to the bottom.
- The SVG refresh previously emptied its plot before reading layout dimensions.
  Version 6.5 builds the replacement while the old SVG remains in place and swaps
  them in one DOM mutation, avoiding a temporary drop in page height.
- The TenneT host uses `overflow-anchor:none` so its changing contents are not
  selected as the browser's scroll anchor, including while its graph is collapsed.
- Normal refreshes do not move the mounted host or focus an element. The original
  collapsed-chart symptom has not been reproduced in a live browser; do not claim
  that emptying the SVG alone explained that part of the report.

## Version 6.7 — annual settlement rates

- EB, belastingvermindering and netbeheer are keyed per calendar year from one
  table (`EB_JAAR`, `VER_JAAR`, `NET_JAAR`, overridable in Financieel settings).
  Legacy cards (`bereken`, Voorschot & verrekening) and Financieel share them.
- Defaults were checked against one Balans Stroom jaarafrekening (Enexis,
  21-10-2025 t/m 21-10-2026): vermindering, netbeheer and leveringskosten match
  to the cent. That invoice showed extra "Netcorrectie" lines (July–October 2026)
  whose relation to dashboard results is not yet verified; do not claim otherwise.
- 2027 EB/vermindering are Belastingplan 2027 values, pending parliament.
  Enexis 2027 netbeheer was not yet set; an empty year falls back to the general amount.

## Version 6.7.1 — TenneT details in €/kWh

- An earlier 6.7.1 (Coulomb out-of-range recalibration) was pushed without the
  user's go-ahead and reverted in cd5fb4f. The published 6.7.1 contains only the
  €/kWh presentation change in the TenneT Details block. Push only with the
  user's explicit approval for that specific release.

## Version 6.8 — imbalance prices without Balans

- From 17-11-2026 00:00 `current-prices` only carries the applied price for
  quarters with battery activity; `settlement_prices_api`,
  `afrr_activated_energy_api` and `results_summary_api` return 403, and
  `current-prices` rejects ranges older than ~27 h. Verified live 18-11-2026.
- Missing `onbalans_import/export` are filled from a localStorage cache
  (`be_onbalans_tenergy_v1`): Tenergy minute data (last minute per quarter) and
  TenneT settlement-prices for quarters listed in `be_onbalans_vraag_v1`.
  Precedence: Balans' own value > TenneT > Tenergy closed > Tenergy running.
  Never overwrite a Balans value; mark filled rows with `beOnbalansBron`.
- Fetching runs in the userscript/extension world (`src/tenergy.js`, TenneT in
  `afrr-market.js`); the MAIN-world dashboard only reads the cache.
- BIDs: `bid_fallback` still appears briefly at the start of a quarter before
  `confirmed` replaces it; capture is live-only. `confirmed` afrr values are the
  settled price, not the bid.

## Version 6.8.1 — regulation-state quarter price, TenneT settlement removed

- TenneT settlement-prices: timestamps and date_from/date_to are Dutch local
  time (no offset); publication lags >1 h; key limit 25/day, 5/min, 1/s
  (x-ratelimit headers, 18-11-2026). The 6.8 official fill was removed.
- Tenergy quarter price follows the regulation state from per-minute activation
  in the Tenergy table (`be_onbalans_tenergy_act_v1`, ≥10 of 15 minutes):
  −1 → min, +1 → max, 2 → afnemen max / invoeden min, 0 or no data → last minute.
  Checked 18-11 14:30: 5.79 €/MWh, equal to a forum user's aFRR settlement.
  Against TenneT on 17-11, last-minute values matched only 5 of 10 quarters.

## Version 6.8.2 — memory leak, BID recovery reach

- Never put a `segment` option (not even a static object) on datasets with many
  points: Chart.js `_computeSegments` then runs per point with two
  `JSON.stringify` calls on every update. On `soc-chart` (Coulomb line ~14k
  points, Balans updates every second) this was ~30,000 stringify/s and grew the
  tab to 3–4 GB in Safari within hours. Our datasets set `segment=false`, which
  also blocks inherited segment options. Measured live 19-11-2026: 300k → ~12k
  stringify per 10 s.
- BID recovery only requests the last 26 h (`RECOVERY_REACH`); a 400 response
  postpones that day by 24 h instead of retrying every 5 min.

## Version 6.8.3 — EPEX fill for missing day-ahead quotes

- From 20-11-2026 `current-prices` returns `day_ahead_import: null` (and
  `day_ahead_afrr_import: null` for mixed quarters) for planned import quarters.
  At the user's explicit request (21-11-2026) `BEDayAhead` fills only these nulls,
  only for planned import quarters, with the public Nord Pool NL day-ahead price
  (€/MWh ÷ 1000, kept 14 days in `be_epex_kwartier_v1`). Mixed quarters use the
  EPEX price too (user's choice). Never overwrite a Balans value; filled rows
  carry `beDayAheadBron: 'epex'` and get a purple plug badge in the top chart
  only. Equality of Balans' dynamic price with raw EPEX was not verified.
- The Coulomb line reuses its point array between Balans' per-second updates
  (`chart.$beMeasuredCache`, keyed by result identity and 5-minute range).

## Version 6.8.3.1 — immediate price labels

- Balans' customerCurrentPrices rebuilds its labels only on its own 15 s refresh
  or a quarter change, so after load/zoom it draws "Import —" for ~15–20 s. The
  label bridge replaces exactly "Import —" with our known all-in price (plus the
  plug badge for EPEX-filled quarters). The bridge also wraps fillText on the
  first draw (`beAllinLabelWrap`). Horizontal labels get the badge below.
- Earlier measurements that forced `chart.update()` hid this delay; reproduce
  with a plain reload instead.

- 6.8.3.2: the schema price (#flow-grid-price) shows the same purple plug via CSS ::after on `data-be-epex`, not an emoji.

## Version 6.8.3.4 — update banner

- The page cannot fetch GitHub (Balans CSP blocks connect-src); the userscript world
  fetches the raw meta.js hourly via GM (`@connect raw.githubusercontent.com`) into
  `be_update_check_v1` + event `be-update-check`; the page shows a banner when newer.
  The extension has no fetcher yet, so no banner there.

## Version 7.0 — Fact(uur)checker, saldering by origin

- Financieel saldering follows art. 50 lid 2 Wbm + art. 2.31 Energiewet: per day renewable export = min(export, `pv_estimated_kwh`), counted in full; other export counts up to 5,000 kWh per contract; never more than import. Days without a pv value get the renewable share of known days. `eligibleConfirmed` is now an advanced override ("alles salderen").
- EB split across 1 January: `taxAllocation` gains `'werkelijk'` (net taxable kWh split by actual net use per calendar year, as Balans invoices). Default stays `'tijd'` (Handboek Milieubelastingen 2026: electricity usually time-proportional; other methods allowed).
- Fact(uur)checker (menu item after Financieel, hash `#factuurchecker`): own PDF text reader (Flate + Type0/ToUnicode, no external library) and parser for Balans invoices; compares each post with the legal model and month energy with results-v2 (`include_vat=1&include_delivery_cost=1`, Balans rejects mixed flags; opslag subtracted). Only extracted numbers are stored (`be_factuurchecker_v1`), never name, address or IBAN.
- Number inputs use `step="any"` so tariffs with five decimals validate.

## Version 7.1 — Fact(uur)checker: gas, netbeheer, outlier days

- Invoices with electricity and gas: the parser tracks `domein` ('elek'/'gas') from the "Jaarafrekening Specificatie Gas/Elektriciteit" headers; gas totals in `totalenGas`. Only electricity is compared with the rules and the dashboard; gas is shown and checked internally.
- Netbeheer per-day tariffs from the invoice are compared with Financieel `networkRates`; a differing tariff is "ⓘ tarief ≠ Financieel" (not an error), with a button that writes the invoice tariffs into `be_overzicht_settings_v1.networkRates`.
- EB with the same taxable kWh total but a different split over the years is shown as an allowed method.
- Months with > € 5 between invoice and dashboard list outlier dashboard days (kWh with € 0, or price far from the month median).
- Image-only PDFs (e.g. "Microsoft Print to PDF") contain no text and cannot be read.

## Version 7.3 — settlement price per quarter

- Cache `be_onbalans_tenergy_v1` (same key/shape) ranks sources by `bron`: `tennet-officieel` > `tennet-12s` > `tenergy` (klaar) > `tenergy` (voorlopig). Older versions treat the new names as non-Tenergy and keep working. A provisional BE row ranks below a closed own price; a definitive BE price always wins.
- `tennet-12s`: computed in `afrr-market.js` (`kwartierUitReeks`) from balance-delta-high-res: op = max upward price with aFRR-in > 0, af = min downward price with aFRR-out > 0, mid = last mid price; state 2 → import max(op,mid), export min(af,mid). Only complete quarters (≥ 70 points, first ≤ +24 s, last ≥ +864 s, a later point exists). Never clip prices.
- Official settlement prices: production limit 25/day, 5/min, 1/s (shared with HA). At most one request per 6 h covering all open quarters (≤ 3 days); today's prices in practice appear the next day. Earlier estimates are kept as `berekend` / `tg`.
- Tenergy: series lags 3 minutes; minute 0–2 belong to the previous quarter; estimate = minute 2 of the next quarter, fetched at most 3× per quarter (3:30, 8:30, 13:30).
- Regulation state is drawn per closed quarter at the bottom of `be-tarief-chart` (bold = official, grey = 12 s, light = Tenergy table).

## Version 7.5 — continuation in DonDerOp/BEdashboard, own forecast chart

- The original author (paqpaqpaq) is no longer a Balans customer. Development continues in
  `DonDerOp/BEdashboard`; `@updateURL`, `@downloadURL`, the update banner and README links point
  there. Name and namespace (`paq.balansenergie`) are unchanged, so an existing installation is
  replaced in place. Installations that still update from the old repository get no updates until
  the script is reinstalled once from the new URL.
- Never commit a customer/installation id, device id, login, name, address or e-mail address:
  not in source, tests, fixtures, screenshots, commit messages or author fields. The installation
  id always comes from the page URL at run time. Test data must be synthetic.
- Verified live 4-12-2026: the Forecast page (`/customer/<id>/forecast/`) only has
  `energy-forecast-chart`; Balans removed the `soc-forecast-chart` canvas, although its page script
  still looks the canvas up once while loading. `forecast_api` returns, per quarter for today and
  tomorrow, `usage_kwh`, `pv_production_kwh`, `pv_direct_kwh`, `pv_external_kwh`, `import_kwh` and
  `export_kwh`; `soc_p10/p50/p90`, `day_ahead_plans` and `battery_power_kw` are gone.
- `import_kwh` already contains the purchased day-ahead energy: quarters planned at 5,000 W showed
  about 1.25 kWh more import than usage. The SOC forecast therefore uses the energy balance
  PV − usage + import − export per quarter (`project`, basis `BE-energiebalans`), anchored at the
  latest fresh Coulomb SOC and clamped per step at 5–100%. Both `import_kwh` and `export_kwh` must
  be finite; otherwise the old PV/usage estimate applies. A native SOC p50 dataset, if Balans
  restores one, still takes precedence (`projectNative`).
- The plugin creates its own Chart.js chart with canvas id `soc-forecast-chart` below "Verbruik en
  opwek", after DOMContentLoaded and only when no such canvas exists. Labels are the ISO quarter
  timestamps of `forecast_api`, so `forecastGrid` validates absolute dates. The existing Coulomb,
  EPEX, plan-badge and hover layers attach to it unchanged.
- Planned quarters come from `/customer/current-prices/api/?start=<ms>&installation=<id>`
  (`dayAheadPlans`: `start`, `end`, `direction`, `quantityW`; same shape as the removed
  `day_ahead_plans`). That API only returns quarters up to now and rejects a window that starts in
  the future (HTTP 400, "maximaal 27 uur"). Whether future plans ever appear there was not observed;
  do not claim it. Plans seen during the session are kept in memory.
- `day_ahead_import` was present again (not null) for planned import quarters on 4-12-2026.
- Extension source lives in `extension/chrome/` with the Chrome/Edge manifest (`background.service_worker`
  only: Chrome reports "'background.scripts' requires manifest version of 2 or lower" otherwise).
  Firefox ≥ 128 has no MV3 service worker; `scripts/firefox-manifest.cjs` derives its manifest
  (`background.scripts`, `browser_specific_settings.gecko`). `extension/firefox/` is generated from
  `extension/chrome/` by `node scripts/release.mjs firefox` (never edit it by hand; a test compares
  the two), and the release builds `BE_dashboard_<version>_firefox.zip` from it.
  Verified 4-12-2026 as an unpacked extension in Chromium and as a temporary add-on in Firefox 161.
  Signing through addons.mozilla.org has not been done.
- `scripts/release.mjs` (Node) replaces the former external `release.py`; `sync-extension` applies
  the uncommitted userscript diff to `extension/chrome/content.js` and lists hunks that exist only in the
  userscript world. Check out with `core.autocrlf=false` (`.gitattributes` enforces `-text`).
- Future planned quarters are no longer published. `expectedGrid` derives expected grid charging
  (import at least 1 kW above usage − PV) and discharging (export at least 1 kW above the PV surplus)
  from `forecast_api` for quarters that have not ended. These are labelled "verwacht", hatched lighter
  with a dashed border, get their own badge and are never summed with confirmed plans. They are an
  inference from Balans' forecast, not a confirmed purchase; do not present them as planned.
- Verified live 4-12-2026 15:06: Balans restored the `soc-forecast-chart` canvas and `forecast_api`
  again returns `soc_p10/p50/p90`, `day_ahead_plans` (including tomorrow's quarters) and
  `battery_power_kw`, plus new fields (`initial_soc`, `forecast_mode`, `model_version`,
  `battery_capacity_kwh`, `quality_flags`). The removal was observed from about 12:30 to 14:00 that
  day. With the native chart present, 7.5 creates no chart of its own and follows SOC p50
  (`BE-planning`); 7.4 works again as well. The own chart is a fallback for when the native canvas
  is missing; treat both states as possible. On that day the inferred "verwacht" block (33.06 kWh)
  equalled the plan Balans published later; one observation, not a guarantee.

## Release files from 7.5 — GitHub Releases, not the repository

- Decided by the maintainer on 4-12-2026: per-version files (`BE_dashboard_<v>.zip`,
  `Balansenergie-All-in-v<v>.user.js/.txt`) and the historical Python build scripts and previews
  are no longer kept in the tree. They remain in git history; tag `archief-releases-tm-7.5` marks
  the last commit that contains them (versions 4.0.1 through 7.5). Do not rewrite history.
- `Balansenergie-All-in.user.js` and `.meta.js` stay in the root of `main`: every installation
  updates from those raw URLs.
- `scripts/release.mjs` writes `dist/BE_dashboard_chrome.zip` and `dist/BE_dashboard_firefox.zip`
  (fixed names, `dist/` is ignored). They are attached to a GitHub Release tagged `v<version>`;
  the README links to `releases/latest/download/<name>`, so the names must not change.
- Userscripts 6.3.2 and 6.6.3 are kept as `tests/fixtures/`: the key-migration test executes the
  old script and the Actueel test compares old and new behaviour.

## Version 7.6 — "Met of zonder accu" in Financieel and the day status on Actueel

The comparison shipped as a beta (maintainer's decision, 9-12-2026): the label "bèta" is in the panel title and intro
(`za-beta`), the Actueel bar ("Accu vandaag (bèta)") and popup header, the dialog "Tarieven en verliezen", the settings
heading, the README and the CHANGELOG. Remove all of them together when it leaves beta.

The comparison answers one question: what would the same house with the same panels have cost without the battery, on a
fixed and on a dynamic contract? It appears in two places:

- Financieel, panel "Met of zonder accu": three columns (with battery, without battery fixed, without battery dynamic)
  over exactly the same days, a cumulative chart, the breakdown per column, a per-day table and a CSV.
- Actueel, bar "Resultaat vandaag": a verdict in words for today so far, with the amounts in the popup and the
  build-up under "Details en uitleg".

### Data, observed live on one installation (5 to 7-12-2026; treat as that, not as a guarantee)

- `results-v2-api` with `interval=day` returns `day_detail.intervals` (96 quarters) with `grid_import_kwh`,
  `grid_export_kwh`, `load_kwh`, `battery_charged_kwh`, `battery_discharged_kwh`, `solar_direct_kwh`,
  `solar_estimated_kwh` and `market_breakdown`. A day Balans has not processed yet has `series: []` and
  `day_detail: null`; yesterday was still unprocessed at 23:00. `market_breakdown` only prices what the battery traded;
  it is not a day-ahead price per quarter.
- The day field `pv_estimated_kwh` equals the sum of the quarter field `solar_estimated_kwh` (21 of 21 days). It is
  not total PV production: `solar_direct_kwh` was 3.2 times higher in November and 1.5 times in June. Its exact
  definition is unknown. The 7.0 saldering rule (renewable export = min(export, `pv_estimated_kwh`)) was left unchanged.
- Grid import and export per quarter are exact to the Wh. Battery, load and PV come from inverter counters: 0.1 kWh
  steps, and about 5 to 7 minutes behind the grid meter. During a 10 kW discharge block the battery quarter values
  were 0.6 to 1.0 kWh off against the grid quarters; sums over four quarters matched. Load, PV and battery share the
  same lag, so load − PV per quarter is consistent; grid − battery per quarter is not (5.5 kWh/day of phantom export).
- `solar_direct_kwh` is rounded to 0.1 kWh per quarter: 2.5 kWh on a day where `history_api` gave 2.587, and 13 kWh
  short over 4-11 to 4-12-2026. `history_api?interval=month` gives the exact daily PV (one request per month); the
  difference is spread over the quarters in proportion to the rounded PV. Load, grid and battery day totals are the
  same in both sources.
- `current-history/api` returns raw samples for the last 25 hours only: `rows` with `t`, `po` (grid W, positive =
  import), `bo` (battery W, positive = discharge, DC side), `l` (load W), `p` (PV on the inverter W, DC), `g` (PV
  elsewhere in the house) and `s` (SoC), median spacing 17 s; `priceSamples` has grid power about every 9 s.
- `load_kwh` excludes inverter and battery losses. Energy balance over 63 days (1-10 to 4-12-2026): inverter-level
  residual (grid − battery − (load − PV)) 4.74 kWh/day; November alone 1.26 kWh/day plus 5.6% of (charge + discharge).
  Raw samples with the battery idle: about 70 W. Discharge/charge ratio at the battery terminals 0.967 (October 0.989,
  November 0.94: the difference is what was in the battery at the month ends). The reported SoC is unreliable.
- Reference from outside (not measured here): a lab test of a SUN-12K-SG04LP3-EU gave 72 to 77 W no-load
  (akkudoktor.net, 3-4-2025); owners report 80 to 135 W. Deye's manual defines the load reading as connected loads
  only.

### Calculation (`beOvMethode`)

- `omvormer` (settings `meting: 'omvormer'`, `verlies: 'meting'`): house without battery per quarter = load − PV ×
  `pvEff`. Only right when the whole house and all panels run through the inverter.
- `model` (`meting: 'omvormer'`, `verlies: 'model'`; the default, chosen by the maintainer on 7-12-2026): per day
  grid − battery − loss model, spread over the quarters like load − PV. Same day totals as `net`.
- `net` (`meting: 'net'`): grid − battery − loss model per hour, for installations where panels or consumers bypass the
  inverter. Per hour because of the lag above.
- Loss model: `idleW` (default 75 W) plus `rte`, the AC round trip excluding idle (default 85%). The battery counters
  are DC at the terminals and the battery itself returns about 96.5% (`BE_ZA_RHO`), so the one-way conversion is
  e = √(rte / 0.965). `pvEff` (default 97%) is what an ordinary PV inverter would have delivered from the DC PV counter.
- A day whose measured inverter loss lies outside −1 kWh − 2% of throughput and 6 kWh/day + 15% of throughput is left
  out in `omvormer` and `model` and reported (one of 63 days had 31 kWh). Many such days, or a clearly negative or
  excessive total, raises the warning that house and panels are probably not all on the inverter.
- Every column covers the same days (those with usable quarter data before today, whether or not their price is in
  yet) and is always incl. energy tax and VAT. The dynamic column appears only when every day in `prijsDagen` has a
  price: the selected days and, before 2027, the other days of the same contract year, because they share the netting.
  Financieel requests prices for exactly those days. The other loss assumption (`model` next to
  `omvormer` and the reverse) is computed over the same days and shown as a second outcome.
- Import and export of the house are kept separate per quarter. A real meter separates them per moment, so this is a
  lower bound for both; until 2027 that hardly matters, after that each missed kWh is worth the difference between the
  import and the export price.

### Tariffs (looked up 6 and 7-12-2026; the fixed contract was checked by a second reader, the dynamic one was not; all adjustable)

- Fixed = Vattenfall one-year fixed: € 0.3140/kWh incl. VAT and the 2027 energy tax (bare € 0.2075 incl. VAT, € 0.1715
  excl.), standing charge € 8.99/month. From 1-1-2027: feed-in compensation € 0.0858/kWh without VAT (exactly the legal
  minimum of 50% of the bare rate excl. VAT, art. 2.34 Energiewet until 2030) and feed-in costs € 0.0453 per exported
  kWh incl. VAT on all export. Until 2027: netting per statement period, compensation only for the non-netted surplus,
  and a fixed scale by total export including the netted part (from 1-5-2026 for example € 262 for 2,000–2,250 kWh),
  entered here as about € 0.123/kWh. Sources: Vattenfall Productvoorwaarden Stroom 6124_010 art. 1.2, "Vaste
  terugleverkosten vanaf 1 mei 2026" (18145), gaslicht.com, energievergelijk.nl, keuze.nl. The offer changes almost
  daily.
- The setting is the rate as an offer states it (`tarief`) plus the tax year inside it (`tariefJaar`, or `kaal`); the
  bare rate is derived and each calendar year gets its own energy tax (a day in 2026 costs about € 0.318).
- Energy tax excl. VAT: 2026 € 0.09161, 2027 € 0.08802 (law of December 2024 plus indexation; the regulation that
  fixes it is published at the end of December).
- The house without battery always nets 100% until 2027 (`beOvZonderInstellingen`): the saldering settings in
  Financieel describe the Balans contract and only affect the with-battery column.
- A year without its own value takes the built-in default of that year, else the last earlier year (`beOvCmpJaar`);
  an empty 2027 therefore never inherits the 2026 amounts, which belong to netting. Only a year before the first known
  one takes the earliest later year: 2025 is calculated with the 2026 amounts (not looked up for 2025). The dialog lists
  2026, 2027, this year and the next, every year that has a stored value and the first year of the contract.
- Before 2027 the dynamic column gives VAT on the price only for the netted share of the export of a contract year; the
  surplus counts without VAT, like the compensation on the fixed contract. This follows from the netting rules; what
  Frank Energie pays for a surplus was not looked up.
- Dynamic = Frank Energie: day-ahead price × 1.21 + surcharge + energy tax; the surcharge is also received on export
  (`dynFeeTerug: 'bij'`). "Per hour" only replaces each quarter price by the mean of its clock hour.
  Looked up 7-12-2026, not checked by a second reader (that check ran into a usage limit): surcharge € 0.01815/kWh incl.
  VAT, published as € 0.0182; on export it is added only on the contract variant with "Slim Terugleveren" consent,
  otherwise a fee is deducted (`'af'`); no feed-in costs; standing charge € 7.25/month in Frank's own comparison table
  (April 2026), € 6.00 on comparison sites; billing per hour by default, per quarter as an option in the app (the
  default here is per quarter, as the maintainer asked). Frank had not published a 2027 feed-in surcharge.
- Day-ahead history: EnergyZero `v1/prices` (one request returns three days of quarter prices, identical to Nord Pool
  for 20-11-2026; Nord Pool refuses dates older than about two months). The userscript/extension world fetches into
  `be_epex_historie_v1` for the dates listed in `be_epex_historie_vraag_v1`. Actueel and Financieel share that list
  through `beOvPrijsVraag`, each replacing only its own wish.

### Actueel

- `beOvVandaag` integrates the raw samples since local midnight (Europe/Amsterdam), split at quarter boundaries and at
  the zero crossing; gaps of more than five minutes do not count. Today's quarter prices come from the price history,
  also when the EPEX switch is off.
- `beOvDagstand` compares it with today's with-battery cost under the rules of the year (before 2027 export counts as
  netted if the Balans contract nets; from 2027 no VAT and no tax credit on export). The change in battery content
  since midnight counts at the cost of today's charging: grid charge at that quarter's all-in import price, solar
  charge at that quarter's export value. Without it the bar would show a loss every morning after a night of charging.
- The bar shows only the verdict in words, rounded to 10 cents; nothing before one hour of samples; when more than a
  tenth of today's with-battery energy has no price yet, the verdict waits. It also waits when more than five minutes
  of samples lack battery power (possible with `omvormer` only), and there is no day status at all when the
  with-battery side does not start at the same moment (a browser clock outside Europe/Amsterdam).
- A failed price request is not an empty day: it is retried after 20 minutes instead of six hours, and Actueel
  re-reads and re-requests today's prices every ten minutes until the day is complete.
- Not changed in 7.6: the bar's own amount still uses the 2026 constants (`EB`, `ACTUEEL_SALDEERT`), so from 1-1-2027
  it credits energy tax and VAT on export that no longer exist. `beOvCalculate` also still returns "unknown" above
  10,000 taxable kWh per contract year, which a trading battery reaches once all import is taxable.

### Planned quarters: import above the plan (maintainer's request, 8-12-2026)

- Observed live on one installation in the night of 8-12-2026 (16 planned quarters, 02:00 to 06:00): `dayAheadPlans[].quantityW`
  is the total grid import of the quarter, house load included (planned 3.16 to 3.17 kWh, measured 3.13 to 3.17 kWh in
  the quarters without aFRR). In quarters that also had aFRR import the meter showed 0.10 to 0.22 kWh more than the plan.
  For those quarters `values` carries `day_ahead_import`, `afrr_import` and `day_ahead_afrr_import`; the last one is the
  unweighted mean of the other two. One aFRR quarter had `afrr_import: null` and no import above the plan.
- `preparePrices`/`applyPlanning` store the planned power on the price row as `dayAheadW` (import plans only, absolute
  value, removed when the quarter is no longer planned). It is archived with the row; rows archived before 7.6 have none.
- `actueelPrijsRij` sets `splitImport: {soort, planW, dyn, boven}` for a planned quarter of exactly one quarter that has
  `dayAheadW` and a finite `day_ahead_import` and is not a carried row; `ki` is then the dynamic price. `soort` is
  `'afrr'` when the quarter also had aFRR import and `'onbalans'` otherwise; `boven` is the matching price
  (`afrr_import` or `onbalans_import`), or null while it is unknown.
- `actueelProjectieBereken` prices the import of such a quarter up to the plan at the dynamic price and the rest at the
  `boven` price. The plan counts pro rata to the measured time in the quarter, so a running or partly measured quarter
  is split the same way. An unknown price above the plan provisionally uses the dynamic price and is reported
  (`onbekendKwh`). Without `dayAheadW` the old rules apply: Balans' mix for a mixed quarter, the dynamic price for a
  planned one.
- Import counts as above the plan from 0.02 kWh; below that the whole quarter is priced at the dynamic price (the
  planned quarters without aFRR already differed from the plan by a few hundredths of a kWh). The amount, the count of
  quarters, the tooltip, the popup and the hatching all use this one limit.
- Balans gives no volume for the aFRR part of a quarter (`afrr_activated_energy_api` returns 403 since 17-11-2026), so
  everything above the plan in a quarter with aFRR counts as aFRR, and a quarter without a plan cannot be split.
- A later response that still lists the plan but without a usable `quantityW` keeps the power seen earlier.
- The result carries `gemengd`: `dynKwh`/`dynEur` (the planned part of all split quarters), `afrr` and `onbalans`
  (`kwh`, `eur`, `onbekendKwh` above the plan), `kwartieren`/`boven` (quarters with aFRR, and how many of those went
  above the plan) and `perKwartier`.
- Where it shows:
  - the power chart (`battery-chart`): plugin `bePlanArcering` in the page script hatches, under the grid line, the
    part up to the plan blue and the part above it purple (aFRR) or yellow (onbalans), in the hatch style of the
    forecast chart. `arcering` in `be-actueel-allin-data` names every planned quarter of today that has a known
    plan: `'afrr'` or `'onbalans'` when import went above the plan (hatched), else `'dyn'` (not hatched). The same
    plugin adds to Balans' tooltip of that chart, for those quarters, the power that counts as planned import
    ("EPEX-inkoop") and, in a hatched quarter, the power above it (`planTooltip` wraps `afterBody` and keeps what
    Balans put there). A quarter of an earlier day is not judged and gets no line: until 9-12-2026 it showed all
    its power as planned import, also when it had gone above the plan;
  - the popup of "Resultaat vandaag": under Import the lines "gepland", "aFRR erboven" and "onbalans erboven", only when
    something was imported above a plan;
  - the tooltip of the tariff chart, for a quarter with aFRR or with import above the plan;
  - the title of the schema price, and "Vandaag tot nu toe" in Financieel.
- How Balans itself settles such a quarter is not known; the split is the maintainer's model. `PRICE_MODEL` was left
  at 2: provisional days are recomputed by the archive maintenance anyway.
- `src/dashboard.js` and `tests/day-ahead-pricing.cjs` (which tests that old copy) still describe the mix rule;
  `tests/gemengd-kwartier.cjs` tests the userscript, including the page-script code of the tooltip and the hatching.

### Impossible imbalance prices (maintainer's request, 9-12-2026)

- Observed by the maintainer on 7-12-2026: Tenergy briefly served .NET's `Decimal.MaxValue` (2^96 − 1) as the
  imbalance price, two values in a row, and corrected it soon after. Those values were no longer in the cache on
  9-12-2026, so they were not seen in this session.
- An imbalance price above € 15 per kWh in absolute value (or infinite) cannot exist: ±15,000 €/MWh is the European
  technical price limit for balancing energy (ACER Decision 03-2022 amending the pricing methodology; Decision 09-2024
  keeps it as the initial value after the transitional period, with an adjustment mechanism still to come). The limit
  itself is a valid price. The cache of that same 7-12-2026 holds exactly 15 and 5.001 for three quarters between 17:00
  and 18:15, next to quarters of 1.5 to 2.5 €/kWh; whether those are real prices or part of the same disturbance is
  not known, and they are left alone. Raise the constant (`GRENS` in `BETenergy` and in
  `src/tenergy.js`, `PRIJS_GRENS` in `src/afrr-market.js`) if the limit is raised.
- Page side (`BETenergy.vulRij`): such a value counts as absent, whether it comes from Balans or from the cache, and is
  also removed from `bewaardeTarieven`. If the quarter then has no usable price of its own, it temporarily takes the
  last usable price of an earlier quarter (the row in the same list unless that one was itself taken over, else the
  cache; at most 96 quarters back), marked `beOnbalansBron: 'vorig-kwartier'`. This is re-derived on every fill, so
  the real price replaces it as soon as it exists; several impossible quarters in a row all take the same last usable
  price. A price that is merely missing is never taken over: the 6.6 rule about carried prices still holds.
- `actueelPrijsRij` reports `onbalansVervangen` (only when the imbalance price of that side is the one applied) and
  makes the row provisional; the tariff chart's tooltip says so. Such a price is not stored in `bewaardeTarieven`.
- Storage side: an impossible price never replaces a usable one, and an impossible stored price never blocks a later
  usable one, whatever its source or `klaar` state. Without anything usable it is stored as it is, so the page can
  recognize it. Within a quarter the Tenergy fetcher takes the last usable minute as a provisional price.
- Not covered: aFRR and day-ahead prices from Balans, and `verloop` observations stored before this change.

### Popup of "Resultaat vandaag" and "Vandaag tot nu toe" (maintainer's request, 8-12-2026)

- The popup only shows the outcome, in one three-column grid (`be-dag-tabel`: description, detail, amount; every
  amount in the last column): import, export, what was paid with the battery, what of that is still in the battery
  (only when that difference is noticeable) and the balance, then both without-battery amounts. The difference on a
  without-battery line is worded from that contract's side and to the cent ("€ 2,78 goedkoper" = that contract was
  cheaper than with the battery); the bar keeps the rounded verdict about the battery. The lower part is always incl.
  energy tax and VAT and says so when the upper part shows bare prices. No explanation in the popup; what delays or
  weakens the verdict is one short line.
- The single link "Details en uitleg" opens Financieel at the panel "Met of zonder accu". Its first block, "Vandaag tot
  nu toe" (`beOvVandaagHtml`), holds the full build-up and every explanation. It is drawn from what Actueel computed
  last (`actueelLaatsteDag`), only for the same installation and at most ten minutes old; opened from another page it
  is absent. The settings dialog is reached from the panel's own button.
- The calculation of the dynamic contract can be checked per quarter as kWh × price (maintainer's request,
  9-12-2026). One table (`beOvKwartierHtml`) shows house consumption, PV production, import, export, the bare
  day-ahead price, the all-in price per kWh and the amount, with the formula below it. The battery is not in it (a
  per-hour version with with-battery columns was dropped the same day: charging hours looked like a loss).
  Consumption is import − export + PV. The PV and consumption columns need the inverter's PV reading and are absent
  with `meting: 'net'`; the export columns appear only on a day with export. It is used in two places:
  - inside "Vandaag tot nu toe" as "Per kwartier: zonder accu op een dynamisch contract" (collapsed by default), from
    `kwartier` in the result of `beOvVandaag`; its total equals the dynamic amount of the first table;
  - in the panel after "Per dag" as "Per kwartier: een dag zonder accu op een dynamisch contract", for one day chosen
    in a select (default the last day of the comparison), from `beOvDagKwartieren` (per hour with `net`). This one is
    also there when Financieel is opened from another page than Actueel. Below the total it ties in with that day's
    amount in "Per dag": the standing charge and, when it is not zero, a line for what the contract-year netting and
    energy tax change. The price per kWh is the one of a contract year with more import than export
    (`beOvCmpTarief`); in the test data the quarters then add up to the day amount exactly.

### Storage and requests

- Quarter data per day lives in `be_zonder_accu_v4:<id>`: load and PV per quarter, grid − battery, AC charge, solar
  charge and discharge per hour, in whole Wh. Older caches (`v1` to `v3`) are removed on load.
- It is fetched one day per request with 1.25 s spacing: on the user's click, and by itself for days of the last week
  (at most three at a time, each day once per page load). A 429 pauses for max(60 s, Retry-After), also for the other
  requests of the plugin (`be_api_retry_until`), and continues, at most eight times per run. After a run that ended
  with an error nothing is fetched automatically until the button is used or the page reloads. A day whose exact PV
  total could not be fetched (`zt`) is offered again after three days.
- Settings are `compare` (with `versie: 2`) inside `be_overzicht_settings_v1`; what an earlier 7.6 test build stored is
  dropped except the connection type. They are edited in the dialog "Tarieven en verliezen" inside the Financieel
  shadow root, opened from the panel and from "Instellingen & uitleg". The link in the Actueel popup opens the panel
  itself (`beOvDoel`).
- The with-battery side uses `total_sell_eur − total_buy_eur`. Whether aFRR/deal payouts (`balance_energie_eur`,
  `deal_customer_share_eur`) are already in `total_sell_eur` is unknown (both were zero on all observed days); the panel
  reports their sum instead of adding it. `savings_vs_fixed_eur` / `savings_vs_dynamic_eur` are Balans' own figures
  with Balans' reference tariffs and are quoted as such.
- `pols()` (All-in toggle, settings gear and CSV download on Resultaten) is never called, already in 6.3.2; that
  panel is unreachable. The copies `src/dashboard.js` and `src/financial-beta.js` are older than the userscript.

## Version 7.7 — inverter loss in Resultaten and the Actueel popup

Requested by the maintainer on 10-12-2026 (announced in GitHub Discussions). Decisions taken that day:

- One loss assumption: the loss fraction is 1 − `compare.rte` (the "Rendement laden en ontladen samen" setting of the
  7.6 comparison, default 85%, so 15% loss), validated by `beOvVerliesModel`. There is no separate percentage setting.
- Lost kWh = fraction × charged kWh. Cost = lost kWh × the average import price of that day, as the line next to it
  shows it (all-in in the popup when all-in is on).
- The spread is in the same prices as the rest of its overview (maintainer's choice, 10-12-2026, after first asking for
  "2 ct each way, so 4 ct" on top): how far the sell price had to be above the buy price to break even after the loss.
  Balans charges market × 1.21 + € 0.02 on import and pays market × 1.21 − € 0.02 on export (`boek` in
  `actueelProjectieBereken`; `OPSLAG` is VAT-inclusive, € 0.0165 without VAT as the Fact(uur)checker found); all-in
  adds energy tax on both sides (`actueelAllin`, netting). `beVerlies(kWh, price, stand)`:
  - `'balans'` (Resultaten, Balans' average prices incl. VAT and surcharge) and `'allin'` (popup all-in): the surcharge
    is inside both prices, so break-even sell price P / rte and spread P × fraction / rte. `spreadMarkt` = that + € 0.04
    is the same spread on the market price incl. VAT; the tooltip gives it, so the 4 ct stay visible.
  - `'kaal'` (popup bare): bare market price without VAT and surcharge; cost per bought kWh P + 0.02 / 1.21, spread
    (P + 0.02 / 1.21) × fraction / rte + 2 × 0.02 / 1.21.
  Test builds of 7.7 first showed a market spread incl. VAT for all modes; that was replaced the same day.
- This is a simple model on purpose: it applies the AC round-trip
  figure to the battery counters (DC at the terminals, see 7.6) and prices the loss at the average import price, not at
  the price of the quarters in which the battery charged. The amount is already inside the day result; it is shown,
  never added.
- `beVerlies` holds the math; `beVerliesResultaten` and the popup only present it.

### Resultaten

- Verified live 10-12-2026: Balans' own table `#summary-table-wrapper` lists per day (month view) or per month the
  columns Datum, Totaal, Handelsresultaat, Besparingen, Bespaarde terugleverkosten, Import/Export (kWh), Gem. prijs
  (inkoop/verkoop), Batterij (laden/ontladen) and a chevron; rows carry `data-period`. Prices are incl. VAT and the
  € 0.02 surcharge, as the page states ("incl. BTW en € 0,02 leverkosten"); `beVerliesResultaten` relies on that for
  the spread (`'balans'`).
- The plugin's own Resultaten layer (`plan`, `herteken`, `beResultatenTabel`) has been switched off since v6; its column
  indices no longer match this table. The 7.7 column is independent of it.
- `beVerliesResultaten` inserts a column "Omvormerverlies (x%)" after the Batterij column. It finds the Batterij and
  Gem. prijs columns by header text and reads the first line of each cell (charged kWh, average import price), so the
  figures can be recomputed from the table itself. Without either header it removes its own cells. Own cells carry
  `data-be-verlies`; a full-width row (one cell with colspan) gets one extra column.
- `startVerliesResultaten` looks the table up every 1.5 s (one id lookup) and puts a MutationObserver on it; the update
  only writes what differs, so its own writes cause one extra pass and then stop. It also reruns on
  `be-financial-settings-update`.

### Actueel

- `verliesRegels` in `actueelResultaatHtml` adds "Omvormerverlies (x%)" under Export, plus a sub-line with the needed
  spread. Charged kWh = `actueelDagEnergie.battery.min` (DC, since Amsterdam midnight), only when its scope is this
  installation and today; price = the average import price of the Import line, all-in or bare as the popup, for both the
  cost and the spread. Not
  shown below 0.05 kWh charged. `≈` marks partial measurements; without a priced import the amount says "prijs volgt".

### Battery content in the day status: wording (maintainer's request, 10-12-2026)

- Reported as confusing: "nog in de accu" read as the whole battery content, and its price only comes from today, also
  for energy charged yesterday. Option A was chosen: same calculation, clearer wording. Valuing the content at a
  running average cost over the last ~25 h (option B) was deferred to a later release.
- `beOvDagstand` returns `prijsBron`: `'laden'` (cost of today's charging), `'inkoop'` (nothing charged today: today's
  average all-in import price) or `'vast'` (no import yet: the fixed tariff). `beOvVoorraadPrijsTekst` turns it into a
  short label and a sentence; when the battery is emptier than at midnight the sentence says that yesterday's cost is
  unknown, so today's price is used.
- Popup: "accu voller/leger dan om middernacht" with "≈ kWh × price" in the middle column and the explanation as a
  tooltip on the name (this replaces the 7.6 rule "no explanation in the popup" for this one line). Financieel
  "Vandaag tot nu toe": "Accu voller/leger dan om middernacht · ≈ kWh × price (label)" and the sentence in the
  explanation.
- The maintainer then read the 6.9 kWh as wrong next to 27.4 kWh import and 4.0 kWh export (10-12-2026). Net grid use
  also feeds the house and the losses (that day: load 13.7 kWh, charged 22.1 kWh, discharged 15.1 kWh at the battery).
  `beOvVoorraadKwhZin` therefore states charged and discharged kWh and that the difference is converted to grid energy
  with the efficiency (`voorraad = (laden − ontladen / 0.965) / e`); it is in the popup tooltip and in Financieel.
- The spread line names its unit ("incl. btw en opslag", "all-in, incl. opslag", "kaal, incl. opslag"); the tooltip of the
  loss line says whether its price is all-in (incl. VAT, surcharge and energy tax) or bare (market price without them).

## Version 7.8 — rate limit on current-history, price updates as deltas, the 24-hour price tiles

Reported by the maintainer on 16-12-2026 ("an update to the dashboard broke all sorts of things, the forecast too").
Observed live that evening on one installation; treat it as that. The maintainer decided the same evening that 7.8
is this fix plus the tiles below, and that the work planned as 7.8 moves to 7.9.

### What Balans changed

- `current-history/api` answers HTTP 429 with `{"error": "history_rate_limited", "retryAfter": n}` and a `Retry-After`
  header above about three requests per minute, counted over all tabs together (three accepted requests within 47 s,
  the next one refused with `Retry-After: 1`; refused requests did not seem to count). Requests with and without
  `sync` share that count: Balans' own page gets the 429 too. On top of it there is a general limit of 100 requests
  per minute for all APIs together (`x-ratelimit-limit`, `x-ratelimit-remaining`, `x-ratelimit-reset` in every
  answer). The history limit itself is not in any header.
- Balans' own Actueel page requests it with `sync=1`: first without a range (answer: the last six hours and a
  `cursor`), then with `cursor`, `start` and `end` (answer: only the changes; `replaceFrom` and `replaceThrough` bound
  the period the returned `rows` and `priceSamples` replace, about the last half hour; an empty update has
  `replaceFrom` after `replaceThrough`). A zoom change is a full request for that range. It handles 429 itself
  (`Retry-After`, between 1 and 60 s) and passes a `URL` object to `fetch`. Live values come over a websocket
  (`/ws/livedata/`, MessagePack). While loading the page made three to four of these requests within half a minute,
  after that one or two per minute: the page alone is at the limit.
- A plain request with `start` and `end` still returns the rows of that range, at most 25 hours back: 2,529 rows for
  25 hours (median spacing 16 s) and about 2 s spacing for one hour, so the same period comes back with other
  timestamps later. Keys: `rows`, `priceSamples`, `latest`, `availableStart`, `availableEnd`, `start`, `end`,
  `resolutionMs`, `cursor`, `lastMeasurement`.
- `current-prices/api`: the page sends `sync=1`, `installation` and, after its first answer, `revision`. With a
  revision the answer holds `quarterUpdates` (`{start, price, discovery, activated, plans}`, `price` being the row as
  in `prices`) and `removedQuarters` instead of `prices`, `afrrDiscovery`, `afrrEventIsps` and `dayAheadPlans`; the page
  merges them (`applyPriceUpdate` in `current_prices.js`). The header `X-Price-Refresh-After` says when to ask again.
  A request without `sync` still returns the full list.
- `forecast_api` was unchanged that evening (it carried `soc_p10/p50/p90` and `day_ahead_plans`).
- New on Actueel: a block "Prijzen afgelopen 24 uur" (`#current-day-prices`, `price-summary/api`). Its answer is
  `averageImport`, `averageExport`, `matchedDirection`, `matchedPrice`, `cheapestImportForExport`, `matchedKwh`,
  `highestExport`, `lowestImport`, `importKwh`, `exportKwh`; the prices are bare and rounded to whole cents by the
  server (0.13, 0.2, 0.11).

### What broke

- Until 7.7 the plugin requested `current-history` itself from three places: the Coulomb counter every 15 s on every
  page, the day result every 30 s on Actueel and the archive every five minutes. That alone exceeded the limit, so
  Balans' own chart stayed empty ("Geen meting bekend") and the plugin's day totals, day result and Coulomb counter
  got nothing.
- Every 429 also set `be_api_retry_until`, and `beApiFetch` then answered every API request with a 429 of its own,
  including Balans' own price requests and `forecast_api`: no price labels, no forecast overlay.

### The fix: `BEHistorie`

- It is the only way to `current-history`. A request from Balans' page (with `sync` or `cursor`) passes through
  unchanged and is read along. A request from the plugin is answered from memory while that covers the requested
  range (its end may be 60 s old, or 100 s while Balans' own refresh is running). The callers are unchanged and keep
  asking for their own range; their abort signal is ignored.
- Otherwise one own request goes out, at most one per 30 s over all tabs (`be_hist_verzoeken_v1` counts the requests
  of the last minute, Balans' own included) and only from a visible tab. A caller whose start is not covered at all
  may use the third slot of the minute, and gets one retry exactly when the `Retry-After` of a refusal ends; a caller
  that only wants a fresher end leaves one slot per minute to Balans. Callers that arrive before the request is sent
  share it, from the earliest start asked. On Actueel a request for an uncovered start fetches the whole 25 hours;
  otherwise it continues five minutes before where the covered part ends. On Actueel Balans' own chart goes first:
  an own request waits for the page's first answer, at most 20 s after loading (`EERST_BALANS`).
- A caller waits at most 20 s for a slot (8 s for a request of Balans that is under way); after that it gets what
  there is if that is at most five minutes old (`beHistorie: 'verouderd'`), else a 429 with the waiting time.
- A full answer replaces what was held for its range (the source thins older rows); a delta replaces
  `replaceFrom`..`replaceThrough` and extends the covered range. For an own request the range asked counts as
  covered, whatever `start` and `end` the answer names: asking again would not help. An `end` within five minutes of
  now counts as now.
- The memory is also kept in IndexedDB (`be-historie-v1`, per installation, rows of the last 26 hours): two seconds
  after the first answer, then every five minutes and when the page is hidden or left. The next page or a second tab
  starts from it, so on Actueel what Balans fetches itself is usually enough. This is what makes the day totals
  appear without an own request; without it the own request kept losing against the page's own requests.
- A 429 on the history sets `be_hist_wacht_tot_v1`, no longer `be_api_retry_until`.
- `window.BEHistorie.status()` gives a version number, counts and ages for checking; `window.BEDagTegels.status()`
  gives the bare outcome of the last tile calculation.
- `window.fetch` is now always wrapped (it used to be skipped when the installation id was unknown at start, and the
  Coulomb counter then went straight to the network). Without an id only `current-history` goes through the plugin.
  The wrapper recognises a `URL` object; its price observer skips answers without `prices`. As a side effect Balans'
  own full price answer now reaches `beOntvangLivePrijzen` as well.

### Price deltas

- `beOnbalansResponse` fills the price rows inside `quarterUpdates` like a full list, for requests from the page
  (`sync`). `beNatievePrijzen` mirrors what the page holds (set by the page's full answer; before that only the rows
  in the delta are filled and nothing is added).
- The provisional row of the running quarter that the plugin adds when Balans has none is sent again with every
  delta, together with the `discovery`, `activated` and `plans` the page already had for that quarter (a delta
  replaces those), and is removed with `price: null` once the quarter is over and Balans still has no row.
- A row the page already holds is sent again when the fill changes it (a provisional cache price became final, or a
  price arrived later); under full answers every refresh did that.
- A `quarterUpdates` entry with a price row was not seen live (the deltas observed were empty); its shape is taken
  from Balans' page script.

### "Prijzen afgelopen 24 uur" (maintainer's requests, 16-12-2026)

- The tiles follow the all-in switch. Because Balans' figures are rounded to cents, the plugin computes the same
  tiles itself over the last 24 hours from the grid power per quarter (`BEHistorie`) and the quarter prices Actueel
  already has (`actueelRijen`; a planned quarter with import above the plan uses the weighted price of
  `actueelProjectieBereken`). `beDagTegelsReken` works in bare prices; showing converts with `actueelAllin`, which is
  exact for averages and extremes because all-in is a fixed conversion per kWh.
- Balans' own elements are left alone: they are hidden (`data-be-dp-weg`) and the plugin puts its own next to them
  (`data-be-dp`). The plugin shows its own figures in both switch positions, with three decimals, and names Balans'
  rounded figure in the tooltip. Without a complete 24 hours (less than 90% measured or more than 10% of the energy
  without a price) Balans' tiles stay; in the all-in position their rounded prices are then converted and shown with ≈.
- The tiles used to appear only when fresh measurements were in, which after loading means after the first answer
  of Balans' own page and under contention up to a minute later (reported by the maintainer, 16-12-2026). Now a first
  result is computed at once from what the memory already holds (`BEHistorie.dekking`, kept in IndexedDB by the
  previous page): the 24 hours up to where those measurements end, if that is at most 15 minutes ago
  (`BE_DAGTEGEL_OUD`), at most ten tries per page and only once the quarter prices are there. The fresh result
  replaces it; an incomplete fresh result does not replace a complete quick one.
- Averages are weighted by kWh. A test build also had tiles with the median import and export price (weighted by
  kWh); they were practically equal to the averages and the maintainer had them removed before the release.
- Lowest import and highest export price only count quarters with at least 0.10 kWh (`BE_DAGTEGEL_DREMPEL`), the
  limit Balans names in the tooltip of those tiles. Behind the price stands the kWh of the quarter (or quarters) with
  exactly that price (maintainer's request, 17-12-2026).
- "Inkoopprijs verkochte stroom" (`beDagTegelsVerkocht`; maintainer's decisions of 17-12-2026): the average import
  price of the 24 hours divided by `compare.rte`, because for every kWh sold 1 / rte kWh was bought. Balans' own
  figure there is `cheapestImportForExport`: the cheapest imported kWh up to the exported volume, without loss.
  Checked live on 16-12-2026 that is what it is (€ 0.1093 for 2.67 kWh next to Balans' 0.11: nineteen quarters with
  5 to 9 Wh of standby import at low imbalance prices, two of them negative, and 2.55 kWh from one planned quarter at
  € 0.1108), so it always lies below the average import price. The maintainer found it unfair to count only the
  cheapest energy as the energy sold, first had the tile replaced by "Verliezen", then chose this: keep the tile,
  add the loss, and use the average price, not the lowest. The tooltip gives the build-up and Balans' figure. It
  assumes the energy sold came from the battery; solar fed in directly was not bought. When Balans labels the tile
  "Verkoopprijs ingekochte stroom" (more export than import) Balans' figure stays. Until the plugin has its own figure the tile shows "…", never
  Balans' figure, not even converted to all-in.
- Tile "Handelswinst" (`beDagTegelsHandel`; maintainer's request, 17-12-2026): the kWh sold × (average export price −
  "Inkoopprijs verkochte stroom"), both as the tiles next to it show them, so it can be recomputed from the tiles; the
  loss is inside the purchase price. Only what was sold to the grid counts, not what the battery delivered to the
  house. In bare prices the € 0.02 surcharge on both sides is not in it, so bare looks better than all-in. Seen live
  on 17-12-2026 all-in: sold energy cost € 0.336 and yielded € 0.333 per kWh.
- The explanation of each tile is behind an (i) (`details`/`summary`, class `be-dp-info`): hover or tap, as with
  "Resultaat vandaag" (maintainer's request, 17-12-2026). The first builds used `title` tooltips, which the maintainer
  did not find and which do not exist on a phone. Balans rewrites the text of its own `dt` and value elements, so the
  (i) sits in the `dd`, never in Balans' label. The content of a closed `details` cannot be shown with CSS alone: a
  first build relied on `:hover` and only opened on a click. Handlers on the document open it on `pointerover` of a
  mouse and close it on `pointerout`, a click pins it, and a click elsewhere or Escape closes it, as
  `actueelResultaatInfoBediening` does for the day result.
- Tile "Verliezen" (`beDagTegelsVerlies`): loss in kWh = (100% − `compare.rte`) of what the battery charged in the
  24 hours, as the 7.7 loss line; its cost = those kWh × the average charge price (charging from the grid at that
  quarter's import price, from solar at its export price). The 7.7 popup line prices the loss at the average import
  price of all import; this tile uses the charge price on purpose. A first test build also showed what the trade
  yielded and the net ("handel + € 1,19 · netto + € 0,42"); the maintainer found that line impossible to understand
  and had it removed the same evening. Do not bring it back in that form.
- Planned day-ahead quarters count at the dynamic price (Balans' own, or the EPEX fill when Balans gives none) and
  import above the plan at the aFRR or imbalance price, exactly as in "Resultaat vandaag"; export counts at the
  imbalance or aFRR price.
- In the first tiles Balans' value is a `span` inside the `dd`, in highest and lowest the `dd` itself; the
  plugin's element is of the same kind and sits directly before it.
- Seen live on 16-12-2026 in both switch positions: bare 0.127 / 0.200 / 0.109 / 0.215 / 0.111 next to Balans' 0.13 /
  0.20 / 0.11 / 0.22 / 0.11; Balans' import volume was about 2 kWh lower while the battery charged at 13 kW, so its
  figure seems to run a few minutes behind.
- `tests/dag-tegels.cjs` covers the calculation. The part that writes the tiles has no automated test.

### "Voorschotten en contract" would not save

- Moved here from the 7.9 work at the maintainer's request (17-12-2026), as a bug fix. Reported for 7.7 on
  11-12-2026: the advance kept returning to its old value. The form now has `novalidate`, every amount has
  `step="any"` (the amount inputs of "Wijzigingen maandbedrag" and of the actual payments still had step 0.01, the
  latter inside a collapsed `details` where the browser cannot show its message and saves nothing), the handler
  rejects an empty or unreadable number instead of reading it as zero, an energy tax above € 10 per kWh is refused,
  and a failure shows "Niet opgeslagen: …" in red next to the button. The reporter got it to save by shortening the
  year rates to four decimals; why the browser refused five decimals on inputs marked `step="any"` was not found.
  The old copies `src/dashboard.js` and `src/financial-beta.js` lost their four-decimal step too.
  `tests/instellingen-formulier.cjs` covers it. Not seen failing or succeeding live by the maintainer's own hand.

### Review and tests

- An agent without context reviewed the first version of the fix (16-12-2026). Fixed afterwards: the EPEX price on
  the re-sent provisional row, rows the page holds that were never refilled, a delta before a full answer, starvation
  of own requests next to the page's own, coverage that trusted the answer's `start` and `end`, waiting without a
  time limit on a request of Balans, callers with different starts in one round. Left as it is: nobody reads
  `beHistorie: 'verouderd'`, so day totals can be up to five minutes behind without a mark; coverage may start up to
  five minutes late (`SPELING`); a request for a range older than 25 hours gets an empty answer without asking.
- Tests: `tests/historie-bron.cjs` (also through `beApiFetch`, with a fake IndexedDB), `tests/prijs-wijzigingen.cjs`
  and `tests/dag-tegels.cjs`, all against the userscript itself. `sync-extension` applies the whole uncommitted diff:
  reset `extension/chrome/content.js` to HEAD before running it a second time.

### Seen live with the fix (16-12-2026, test build)

- Actueel loaded with one request of Balans and none of the plugin once IndexedDB held the day; chart, price labels,
  day totals, day result and the forecast overlay were back. Historie, Voorspelling, Resultaten, Financieel and the
  Fact(uur)checker opened without errors.
- With a second Actueel tab open, Balans' own chart stayed empty for more than a minute ("Historie vernieuwt over
  … s"): the two pages together exceed the limit.

### Not changed, not known

- The plugin still requests `current-prices` itself every 15 s on Actueel. If Balans limits that API too, the same
  approach applies: read the page's own answers along.
- A dashboard tab that still runs an older version keeps using up the limit for the other tabs until it is reloaded.
- Two visible Actueel tabs make Balans' own page hit the limit by itself; the plugin cannot change that.
