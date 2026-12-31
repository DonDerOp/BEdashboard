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
- 2027 EB/vermindering are Belastingplan 2027 values after the rectification of 16-09-2026; the Senate adopted the plan
  on 15-12-2026. The amounts have not been checked against a tariff table published after that.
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
  the two), and the release builds `BE_dashboard_firefox.zip` from it.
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

## Version 7.9 — 2027 year rules, battery tax correction, break-even spread, best plan in hindsight

Planned and built as 7.8; on 16-12-2026 the maintainer moved it to 7.9, because 7.8 became the fix for the rate limit
above. Comments with the label "7.8:" on this work were relabeled to "7.9:" when it was put on top of the released 7.8
(22-12-2026); in the text below a few mentions of "7.8" still mean this work. The 7.8 tiles of "Prijzen afgelopen 24 uur" (`beDagTegels*`) call `actueelAllin` without a time, which
in this tree means the rules of the current year: a window across 1 January needs a conversion per quarter. Until
then `tests/dag-tegels.cjs` fails here, because its context lacks `beAllin` and `beJaarRegels`.

Requested by the maintainer on 10 and 11-12-2026. Decisions taken those days:

- Netting ends on 1-1-2027 (Kamerbrief Financiën 7-12-2026, kenmerk 2026-0000498712). From that date export earns no
  energy tax and no VAT: Balans confirmed to the maintainer (10-12-2026) that export carries no VAT. Export all-in is then
  market − `OPSLAG` / `BTW`.
- Balans also confirmed that it applies the energy-tax correction for home batteries; the setting `compare.ebCorrectie`
  defaults to on. The method is the one TNO reviewed for Zonneplan (TNO memo "Correctie dubbele energiebelasting
  thuisbatterijen", 7-12-2026, p. 3): per quarter `min(import, charge)` and `min(export, discharge)`; per period (a
  calendar month, the memo's proposal) volume = min(factor × Σ discharge-to-grid, Σ charge-from-grid). The factor is set
  yearly by the government; `compare.corrFactor` defaults to 1.10, the memo's example. Whether Balans uses exactly this
  method and period is not known. Solar exported while the battery does not discharge never counts; the TNO workshop
  report (TNO-2026-19025, slide 6) notes that hybrid inverters cannot separate battery discharge from solar export with
  the proposed meters.
- Every quarter uses the rules of its own Dutch calendar year (`beJaarOp`: on 1 January the Netherlands is always UTC+1,
  so the UTC year of t + 1 h is the Dutch year). `beJaarRegels(jaar)` gives `ebBtw` (energy tax incl. VAT rounded to five
  decimals as Balans invoices: 2026 € 0.11085, 2027 € 0.10650), `oud`, `saldeert`, `correctie` and `factor`;
  `beAllin`/`beKaalUit` convert. `ACTUEEL_SALDEERT` is gone; `saldeert` is simply true up to and including 2026, as
  Actueel calculated until 7.7 (the saldering setting of Financieel only affects the settlement there; a first 7.8
  build let it change Actueel, which the review of 11-12-2026 flagged as an unrequested change). The page scripts (bridge `allin`, BID `displayPrice`, EPEX
  line) get `jaren` in `be-actueel-allin-data` and pick the year of the quarter; `eb`/`saldeert` remain for the current
  year. `src/bid.js` and `src/epex.js` mirror the change; the extension's `epex.js`/`epex-bridge.js` were edited by hand
  because `sync-extension` cannot map those hunks.
- The spread line is now "spread voor quitte" (break-even): profit only above it. It is always computed all-in and then
  converted to the prices shown (maintainer's option A, 10-12-2026), so bare and all-in give the same verdict:
  Q = (P − k × EB) / rte with k = min(factor × rte, 1) from 2027 with the correction, else 0. Bare: Q back through the
  export formula of the year. Resultaten ('balans', Balans' prices without EB): P + EB, then back. Example, bare import
  € 0.152 and rte 85%: 2026 € 0.079, 2027 with correction € 0.113, without € 0.230.
- The popup shows "Correctie thuisbatterij" from 2027 (all-in only), computed over today from the raw samples
  (`beOvVandaag` now returns `corr = {laad, ont}` from `po`/`bo` per quarter), and adds it to the bar's amount.
  `beOvDagstand` subtracts it as well. Today as the period is an approximation of the monthly method.
- Financieel: `beOvCalculate(rows, settings, kwartier)` calls `beOvCorrectie`, which sets `r.corrKwh` per day for days
  from 2027: per calendar month, distributed over the days in proportion to their charge-from-grid. With the quarter
  cache it uses quarter data (`corrBron: 'kwartier'`), otherwise day totals (`'dag'`, which overestimates; the
  calculation note says how many days). `taxable` drops and `ebCreditEx` carries the refund; the 10,000 kWh check uses
  taxable import. Forecast rows get no correction.
- Quarter cache (`be_zonder_accu_v4`, key unchanged): days fetched from 7.8 also hold `gi`, `ge`, `bc`, `bd` (grid import,
  export, battery charge, discharge per quarter, whole Wh). `beOvKwartierVol` checks them. Financieel only needs them for days from
  1-1-2027 (`beOvKwartierKlaar`), so days of 2026 fetched by an earlier version are not offered again. About 2 kB per
  day.
- Best plan in hindsight (beta; maintainer's requests of 11-12-2026), one chosen day, on its own page "Beste plan
  achteraf". `beOptimaal` runs a dynamic programme over battery content per quarter (at most 400 levels) with the same
  house (`beOvKwartierNet`, idle loss added in every quarter), curtailment of PV when the export price is negative, the AC
  power limit (`compare.accuKw`, then Balans' `battery_power_kw`, else the highest of that day) and the loss model (content
  in charge-side units as `voorraad`: charge A → e·A, discharge B costs B / (e·ρ)). Capacity: `compare.accuKwh`, else the
  Coulomb setting `be-own-soc-settings:<id>`, else Balans' own figure (`beOptBalansAccu`). Start at midnight: a measured
  value if given, else the middle of the range the actual day's trajectory allows; the plan must end where the actual day
  ended. From 2027 the correction is non-linear, so six searches run (none, and five weightings of a bonus on
  discharge-to-grid against one on charge-from-grid) and the plan with the lowest exact cost wins. That is an
  approximation: with only the two extremes a trial left up to 8% of the maximum on the table, so the page does not call
  the 2027 maximum an upper bound. `beOptimaalBlokken` groups the plan into actions (a
  block of at most half an hour between two equal blocks is absorbed); `tests/beste-plan.cjs` covers it.
- Markets, observed live on one installation on 11-12-2026 (days 7 and 8-12-2026; treat as that): `results-v2-api` with
  `interval=day` gives per quarter `market_breakdown` with `purchases` and `sales`, each `{market, label, volume_kwh,
  price_eur_per_kwh, amount_eur}`, plus `delivery` (`price_eur_per_kwh` 0.019965) and `include_vat`. Markets seen:
  purchases `day_ahead`, `imbalance` ("Onbalans (tekort)") and `afrr`; sales `imbalance` ("Onbalans (overschot)") and
  `afrr`; no day-ahead sales. `import_cost_eur` = Σ amounts + delivery, `export_revenue_eur` = Σ amounts − delivery; the
  purchase volumes add up to `grid_import_kwh`. The day-ahead price equalled the EPEX quarter price × 1.21 to five
  decimals, and the imbalance price equalled the own imbalance cache (`be_onbalans_tenergy_v1`, `ki`). The quarter also
  has `planned_import_kwh`, `afrr_import_kwh` and `afrr_export_kwh`. On 8-12-2026: 52.9 kWh day-ahead in 17 quarters,
  15.5 kWh aFRR, 1.9 kWh imbalance.
- What the plan may do (maintainer's decision, 13-12-2026; it replaces the first 7.8 rule "import at the lower of
  day-ahead and imbalance, export on imbalance"): the house takes from the grid only at the imbalance price (buying
  the house's own use on day-ahead is not realistic now); the battery charges from the grid on imbalance or day-ahead
  and discharges to the grid on imbalance or day-ahead, whichever is better; and the house can live from the battery.
  Power per market (`reken` in `beOptimaal`): on imbalance the house's use comes on top of the charging power (the grid
  may deliver more than the battery's power); on day-ahead house and battery together stay within the power, and only
  what goes into the battery is bought on day-ahead. When discharging, the house's use is subtracted: only what
  reaches the grid is sold. Balans does not sell on day-ahead (no day-ahead sales seen in its settlement); the plan
  does on purpose, to show what it would yield (maintainer, 13-12-2026). `zonderDa` gives the same result without
  that, and the page states the difference.
  aFRR is not a choice in the plan (TenneT activates it), so the actual
  day can beat the plan. Imbalance prices per quarter (`beOptPrijzen`): Balans' own price of that quarter first, else the
  imbalance cache, else unknown: then only day-ahead remains for import and the day-ahead price stands in for export
  (`prijsMis` counts those quarters; the page then shows no score at all, see below). The cache only holds quarters
  fetched while the browser was open, at most 60 days, and only closed prices (`klaar`) count: a provisional estimate
  from the middle of a quarter does not make a day complete. Prices above € 15 per kWh count as unknown. The plan may buy on
  day-ahead in one quarter and sell on imbalance in the next; that follows from the prices and is intended.
- The actual day is costed at what Balans settled per market (`beOptMarkt`: volume × price, with the same surcharge, tax
  and year rules as the plan); volume without a market counts at the plan's price and is reported. Score:
  `stil` = cost with a battery that does nothing (house plus idle at the best price per quarter); `max` = `stil` − the
  best plan that ends where the day started (the DP gives every end level in one pass); `gemist` = actual − plan (same
  end level); `opbrengst` = `max` − `gemist`; `score` = `opbrengst` / `max`, absent when less than € 0.25 was to be had.
  Using the round-trip plan for `max` keeps energy that is still in the battery at midnight out of the percentage.
  `gemist` splits into `gemistMarkt` (the same flows at the best market per quarter) and `gemistMoment` (the rest). The
  page lists per market segment what the same energy would have cost on the other market, in total and only for the
  quarters where that market was better. The comparison with a house without battery was removed from this page at
  the maintainer's request; `stil` is only the zero point of the score.
- Page "Beste plan achteraf": menu item directly below Financieel (`data-be-plan-link`; the Fact(uur)checker goes after
  it), hash `#beste-plan`, its own layer and shadow root like the Fact(uur)checker. It offers the last 31 days and fetches
  the chosen day itself: one `results-v2-api` request per day, only for the day in view, at least 1.25 s apart, honouring
  `be_api_retry_until`; a day Balans has not processed says so. The request uses `include_vat=0` and
  `include_delivery_cost=0`, like Financieel: the market prices are then bare (checked live 11-12-2026: 0.2301 against
  0.278421 with VAT), also if Balans reports 2027 sales without VAT. Quarter data and settlement are kept in
  `be_plan_dagen_v1:<id>` for the 31 newest dates. A day fetched within a few days of itself whose settlement was
  missing or incomplete is fetched once more per page load, an hour later at the earliest. Quarter data that Financieel already holds with the
  exact PV total take precedence. `beOptDag` computes one day (method from the settings; without consumption values
  `net`). `beOptGrafiekHtml` draws three SVG charts on one time axis: state of charge (plan solid, actual dashed); the
  all-in prices (day-ahead import, imbalance import and export) under a strip with the market of plan and actual per
  quarter; and the battery's actions as a strip with charge/discharge per quarter (plan as bars, actual as a line).
  Markets and actions are in separate charts: five hues together failed the colour check (violet against blue, magenta
  against aqua), and yellow failed against orange. Imbalance spikes far outside the day-ahead range are clipped and
  reported. Pointing at a chart shows that quarter in words (`beOptKwartierTekst`).
- Charts reworked (maintainer, 13-12-2026: the strips and the line over the bars did not show at a glance what
  happened): the first chart shows, per quarter, what the battery did in two lanes on the same scale, the best plan
  above and the actual day below; up is charging, down is discharging, the colour says charge, discharge to the grid
  or live from the battery, and hatching marks day-ahead. Then the prices, then the state of charge. A table
  `beOptVergelijkHtml` puts plan and actual side by side in numbers: charged from the grid (of which on day-ahead),
  discharged to the grid, house from the battery, cost of the day.
- Balans' own battery figures: `forecast_api` returns `battery_capacity_kwh` and `battery_power_kw`; the capacity
  equalled "Opslag" under Account → Omvormer en opslag (48.2 kWh on one installation, 11-12-2026). `beOptBalansAccu`
  stores them per installation in `be_accu_balans_v1:<id>` for a week and fetches them at most once per page load.
- Settings added to `compare`: `ebCorrectie`, `corrFactor`, `accuKwh`, `accuKw`, `accuMin` (default 5%), in two new
  fieldsets of "Tarieven en verliezen".
- This resolves the 7.6 limitation that the bar's own amount used the 2026 constants after 1-1-2027.
- Popup of "Resultaat vandaag", layout (reported with a screenshot on 11-12-2026, 7.7): the three-column grid let one long
  middle cell (the spread with its unit) squeeze the description to one word per line and overlap it. From 7.8 the popup
  is 430 px wide, the description keeps at least 8.5 em, the middle cell may wrap, an empty middle cell lets the
  description span two columns and an empty amount lets the middle cell span to the right (CSS `:has`, inside
  `@supports`; `regel()` must keep emitting truly empty cells). Up to 700 px wide the middle cell goes below the
  description (two columns, `grid-auto-flow: dense`; an empty amount cell stays in the grid there, otherwise a later
  amount fills the gap). Checked live at 430 and 300 px in Chrome, not on a phone.
- "Voorschotten en contract" would not save (reported for 7.7 on 11-12-2026: the advance kept returning to 42.98). The
  two day amounts with five-decimal defaults (`cfg-supplier`, `cfg-network`) had `step="0.0001"` in 6.7 to 6.8.x and
  refused their own default; 7.0 changed them to `step="any"`, and the shipped 7.7 userscript and extensions have that.
  The old copies `src/dashboard.js` and `src/financial-beta.js` still had the four-decimal step, which misled an
  earlier analysis. What still could block the whole form in 7.7: the amount inputs of "Wijzigingen maandbedrag" and of
  the actual payments had step 0.01, the latter inside a collapsed `<details>`, where the browser cannot show its
  message and saves nothing. The reporter (on 7.7) got it to save by shortening the year rates to four decimals, so
  their browser rejected five-decimal values in this form; why it did so for inputs marked `step="any"` was not found. From 7.8 the form has `novalidate`,
  every amount has `step="any"`, the handler rejects an empty number field instead of reading it as zero, and a
  failure shows "Niet opgeslagen: …" in red next to the button. `tests/instellingen-formulier.cjs` covers it.
- Why the plan page sometimes lacks an imbalance price (asked by the maintainer, 11-12-2026): Balans' settlement only
  names an imbalance price in quarters where something was settled on imbalance (on days before the cache existed
  about 90 of 96 quarters, import side only, because a few Wh of imbalance import occur in most quarters), and the own
  cache only holds quarters seen while the dashboard was open. A quarter settled entirely on day-ahead or aFRR with the
  dashboard closed has neither; exactly those quarters are then left out of the market comparison, and the page says
  why. The public Tenergy source only serves the current day.
- Missing imbalance prices make the maximum uncomputable (maintainer's decision, 11-12-2026: anything else gives a
  distorted picture). `beOptimaal` returns `volledig` (every quarter has both imbalance prices); when it is false the
  page shows a warning block and no score, no plan, no charts and no assumptions, only the market table (which names
  what it leaves out) and the actual cost. `beOptTennetTekst` says what can be done.
- TenneT fill for the plan page (maintainer's request, 11-12-2026; built without a key at hand, so the request itself
  has not been seen succeeding live): the page writes `be_onbalans_plan_vraag_v1` = `{start, end, dag, op}` (the range
  of all 31 days it offers, `BE_PLAN_TERUG`, and the day in view) whenever the day in view is incomplete, at most once a
  minute or at once for another day, and fires `be-onbalans-plan-vraag`. `afrr-market.js` (`planWens`, start of
  `refreshSettlement`) honours a request that is at most ten minutes old: one settlement request for a chunk around
  the day in view, through the shared planner and daily budget, results written straight into the imbalance cache
  (`schrijfOfficieel`; the planner only keeps two days). TenneT's specification (Aether - Settlement Prices 1.5.1,
  developer.tennet.eu/specs, parameter `date_to`, read 11-12-2026) says "maximum range is 1 month"; a range of 31 days
  and four hours got HTTP 422 that day. The spec also gives the production limits the planner already uses (1 per
  second, 5 per minute, 25 per day). A chunk is 27 days (`PLAN_DAGEN`): with four hours of margins that stays below the
  shortest month. Should TenneT lower the limit, the chunk halves after every 422 down to one day, and the size that
  works is kept in the status (`dagen`). A day that was fetched is not fetched again (maintainer, 11-12-2026: official
  prices do not change): `gedaan` keeps the fetched chunks as long as the cache keeps their prices. Only a fetch made
  within two days after the day (TenneT usually publishes a day's prices the day after) may be repeated after six
  hours. After another error the same day waits fifteen minutes. It reports through
  `be_onbalans_plan_status_v1` = `{sleutel, bezig, wacht, dagen, gedaan, poging: {start, end, op, n, fout, kleiner}}` and
  `be-onbalans-plan-status`. `sleutel` is a boolean; the key itself never leaves the private storage. The key needs
  access to TenneT's Settlement Prices; the key instructions say so. `tests/plan-verrekenprijzen.cjs` covers the
  request logic with a stubbed planner. Seen live on 11-12-2026 with the maintainer's own key: the status reported the
  key and the planner's waiting time, and the regular fill had written official prices, so the key had access. The
  planner made the page wait fifteen minutes after that regular request (its pacing for settlement prices); a plan
  request now reserves with `haast`, which shortens only that own pacing to one minute after a successful request or
  after a refused range (422). Back-off after any other failure, the daily limit of 25 and the per-minute limit are
  unchanged. The plan request itself had not yet succeeded live when this was written.
- Review by an agent without context (11-12-2026), fixed afterwards: the points above marked as such, and further: a
  chunk that reached "now" counts as covering the day in view (`open`), otherwise yesterday was requested every quarter
  after midnight; the page renews its request every minute while an incomplete day is in view (it used to lapse
  without outside events); in the night of the switch to winter time a response without time zone maps 02:00 to 03:00
  twice, and `parseSettlement` now leaves only those quarters unknown instead of rejecting the whole response (any
  other contradiction still throws); error texts are escaped before they go into the page; the year rates in the
  settings form keep their own checks; the forecast price labels (`financialForecastPrice`) show export from 2027
  without VAT. Not changed: the plugin's own Resultaten layer (switched off since v6) still has 2026 constants, the
  2027 loss amount in the popup is not exactly kWh × price, and the page module itself has no automated test.
- Menu highlight (reported 11-12-2026): with "Beste plan achteraf" or the Fact(uur)checker open, the menu item of the
  page underneath stayed highlighted. Both now remove `active` from the other menu links on opening and restore it on
  closing, as Financieel already did.
- The plan page states that the calculation may still change while it is in beta (maintainer's request, 11-12-2026).


### Loading speed on Actueel (maintainer's request, 21-12-2026)

Reported by the maintainer: since 7.8 the tiles took long to appear after opening the dashboard. Measured live on
21-12-2026 with the installed 7.8 (one installation, one tab):

- Balans' limit on `current-history` was gone that day: fourteen requests within a minute, with and without `sync`,
  all got 200 (a 25-hour request without `sync` took 0.2 s). Balans' own Actueel page made five requests in its first
  17 s, two at a time.
- Tampermonkey ran the userscript after the page's first history request (sent at 0.24 s), so `BEHistorie` never saw
  Balans' first full answer. Before 7.9 an own request then waited the whole `EERST_BALANS` (20 s): day totals and the
  plugin's 24-hour tiles appeared at 20.9 s. With an empty cache (just logged in) it took 63 s, because the counter
  also counted Balans' own requests and refused the plugin twice ("daghistorie ophalen mislukt: HTTP 429" without a
  request to Balans).
- On a reload the IndexedDB save on `pagehide` did not finish; the copy the next page started from was the save two
  seconds after the first answer, minutes older.

Changes in `BEHistorie` (status version 15):

- The counter budget and the priority for Balans' chart (`EERST_BALANS`) only apply while the limit is known to hold:
  `be_hist_limiet_v1` records the last 429 on the history, and the limit counts as active for 24 hours after it
  (`limiet()`). A `Retry-After` always applies. Between own requests, across tabs: 30 s (`EIGEN_TUSSENTIJD`) while
  the limit holds, otherwise 2 s (`EIGEN_KORT`, since status version 21).
- Even under the limit there is no wait for Balans' first answer when the page requested the history before the
  script started (`natiefGemist()`, from the browser's resource timing). It is checked while waiting, because a request
  is only listed once it has finished.
- After waiting, an own request first checks the memory again: if an answer of Balans' page now covers the range, no
  request goes out (in 7.8 it went out anyway and took a slot from Balans' chart).
- The memory is saved to IndexedDB at most every 30 s (was five minutes), always 2 s after a change.
- `status()` also reports `limiet` and `natiefGemist`.

On Actueel the day totals in the legend are now shown at once from what `BEHistorie` holds (`BEHistorie.dekking`, from
midnight to where the stored measurements end, with ~ when that is more than five minutes ago) until the fresh answer
replaces them, as "Resultaat vandaag" already did from the day archive.

Seen live with the test build on 21-12-2026 (reload, cache from the previous page): "Resultaat vandaag" at 1.2 s,
day totals and all 24-hour tiles at 2.6 s, without an own request (7.8: 20.9 s). The limit path (a 429 seen) was not
seen live; `tests/historie-bron.cjs` covers it (cases 7, 19 and 21 to 24).

### Fixed contract at the start of the contract year (maintainer's request, 21-12-2026)

The maintainer wanted the fixed contract without battery to be the one that could have been taken out when the
contract started, as a fair comparison: from January 2025, 1-year fixed only.

- Source: ACM, Monitor Consumentenmarkt Energie, page "Prijstrends", series "Vast ≤ 1 jaar": the median of the offered
  rates of new fixed contracts of at most one year, electricity single rate, per kWh incl. energy tax and VAT, on the
  first day of each month (ACM's explanation of the monitor says it calculates with the offer on the first day of the
  month). The standing charge is not in it. That the energy tax is in it follows from the values: without it the
  supply rate would be far above CBS' average. Read on 21-12-2026 into `BE_VAST_ACM`. ACM switches data export off:
  the tooltips give two decimals (all of 2025); for 2026 the third decimal was read from the chart's pixels and every
  point checked against its tooltip. July 2025 lies under another line in the chart and cannot be pointed at (June
  and August are 0.27). An ACM news item of 8-4-2026 gave 0.29 for April 2026; the monitor later shows 0.28 (0.283).
  Update the table at every release; there is no API (the Tableau view sits behind a bot check for plain HTTP).
- Not used: CBS StatLine 85592NED (free API, CORS `*`, but fixed and variable, new and existing contracts mixed, so it
  lags: in April 2026 new 1-year offers rose from 0.239 to 0.283 while the CBS average fell), energievergelijk.nl
  (fixed and variable mixed), the Consumentenbond (current month only), Vattenfall (no tariff archive).
- `compare.vastBron`: `'acm'` (default) or `'eigen'` (the rate entered, as before). Settings stored before 7.9 keep
  `'eigen'` when the rate differs from the default offer, otherwise they get `'acm'`.
- With `'acm'` every contract year (from `cfg.start`, `beOvContract`) takes the median of the month in which it
  begins: a 1-year contract is renewed at the then current offer on the anniversary (`beOvVastAcm`). The supply part
  (median − energy tax of that month's year, incl. VAT) stays fixed for the contract year; the energy tax is that of
  the calendar year. A month after the table takes the newest month and says so in the explanation; a month before it
  the oldest.
- `beOvCmpKaal(settings, dag)` and `beOvCmpTarief(settings, jaar, dag)` take the day; `beOvZonderAccuRijen` uses the
  start of each contract-year group. The break-even point is computed with `vastPlus` (an offset on the supply rate);
  with `'acm'` it is shown as the difference from the median (`breakEvenPlus`), since the rate differs per year.
- The settings dialog has a choice "Welk tarief"; with the ACM median the own-rate fields are disabled and an invalid
  own rate does not block saving (a valid one is kept).
- `tests/financial-zonder-accu.cjs` covers the table lookup (first and last day of a contract year, the anniversary,
  before and after the table), the equality with an own rate inside one contract year, a period across the
  anniversary, the break-even point, reading old settings, the dialog and the explanation. Not yet seen live.

### Tile "Gemiste handel" and the plan over the last 24 hours (maintainer's request, 21-12-2026)

- Request: a tile next to "Handelswinst" and "Verliezen" with the trade that was missed in the last 24 hours (the
  maximum return in hindsight), and to pick the hindsight plan up again.
- Seen live on 21-12-2026: the page "Beste plan achteraf" worked for 8-12-2026 (36% of the maximum), but for the day
  before (20-12, asked at 13:00) `results-v2-api` answered HTTP 400 with `{"error": {"code": "period_not_available"}}`
  and the page showed "Ophalen mislukt (HTTP 400)". The page now reads that code as "not processed yet". Balans
  therefore has no quarter data for the newest day, which is why the tile works from the raw measurements instead.
- `beOptVenster(metingen, vanaf, tot, o)`: the plan for a window of whole quarters that does not start at midnight.
  The quarters come from `beOvVandaag` (which now also returns `ruw = {huis, net}` per quarter start, before its early
  return without a tariff): the house without battery by the method of the settings ('net' without consumption
  values), PV as AC, and grid import/export and battery charge/discharge in whole Wh. Every quarter must exist and
  together they must cover 97% of the window, else `reden: 'data'`. Day-ahead prices come from a function per quarter
  start (price history of both dates, else the EPEX card), imbalance prices from the cache (`klaar` only). The start
  level is the measured state of charge (`s`, percent) of the sample nearest the start, at most five minutes away;
  the plan ends where the battery actually ended. One tax year per run: a window across 1 January gives
  `reden: 'jaarwissel'` (the tile then says so; on 1-1-2027 it shows no figure until midnight has left the window).
- `beOptVensterMarkt` builds what `beOptMarkt` reads from Balans' settlement, but from Actueel's quarter rows
  (`actueelPrijsRij`): a planned quarter counts import up to the plan on day-ahead at the dynamic price and the rest
  at the price above it (aFRR or imbalance), as `actueelProjectieBereken` does; otherwise all import on the row's
  market at `ki`, all export at `ke` on aFRR or imbalance. So the actual hours are costed at the prices Actueel shows,
  aFRR included. This is the plugin's reading of the prices, not Balans' settlement; the two were not compared.
- `beOptAccu` holds the choice of capacity and power that `beOptDag` had inline.
- The tile (`beDagTegelsGemist`, drawn by `extra('gemist', …)` after "Handelswinst"): the missed amount (never below
  zero), behind it the share of the maximum that was achieved, and behind the (i) what plan and actual charged from
  and discharged to the grid, the cost of both, the maximum, what selling on day-ahead adds, the state of charge at
  the start and now. Always all-in, also with the switch on bare: the plan chooses on what is really paid, and bare
  prices would give another plan. Without a result the tile shows "—" and the reason. `beDagTegelsPlan` computes
  once per quarter (and again, at the pace of the tile refresh, while something was missing); the tile refresh now
  asks the history from the start of the quarter-aligned window, up to a quarter earlier than before.
- Tests: `tests/venster-plan.cjs` (a window from 13:15, an idle and an active battery, equality with `beOptimaal`
  called directly, missing measurements, prices and capacity, the year change on both sides, the market rows, the
  tile texts). `tests/dag-tegels.cjs` runs again in this tree: its context now loads the year rules and fixes the
  clock in 2026. Still open from the note at the top of this section: the other 24-hour tiles convert a window across
  1 January with the rules of the current year only.
- Not built: the last 24 hours as a choice on the page "Beste plan achteraf" (the page's texts and charts assume a
  calendar day). Not yet seen live.

### Reviews of 21-12-2026 (two agents without context) and what changed afterwards

Review of the day's changes (hub, day totals, fixed contract). Fixed:

- `beOvDialoogTekst` with the ACM median gave one line per calendar year with today's contract year for both; it now
  gives one piece per contract year and calendar year it touches, from today.
- Hub: after waiting, the wider freshness margin only applies when a request of Balans recently succeeded
  (`natiefGoed`), not when one merely started. An empty delta only extends the coverage when the coverage itself was
  fresh (`VERS_NATIEF`): the script misses the page's first full answer, so stored coverage of hours ago used to
  count as "up to now" after one empty delta, with a hole in between. This predates 7.9 and was hidden by the own
  request that used to follow. An answer to a cursor request without `replaceFrom` no longer wipes anything.
- Day totals from stored measurements carry `bewaard`; when those end more than five minutes ago `actueelDagstand`
  gives no verdict and the loss line gets ≈.
- `beOvDagstand` takes the day for the contract year; `beOvVastAcm` takes the last earlier month for a month missing
  inside the table; the explanation names the year of each contract-year start and says that feed-in compensation
  and costs are the settings' own, not ACM's; the ACM break-even is only shown when the rate it implies is above
  € 0.05; the dialog says where the contract start date is set (it defaults to 4-11-2025 when never entered).

Not changed: 30 s between own requests still gives a caller with an earlier start a synthetic 429 when another own
request went out within about ten seconds; the 12 s abort of the day request does not reach the hub.

Independent check of `beOptimaal` (a second implementation written from the documented model; scripts were in the
session's scratch folder, not in the repo): optimum, round-trip optimum, `stil`, actual cost and `zonderDa` agreed to
1e-9 in 4,600 small and 1,500 full-day cases under the 2026 rules; eleven deliberate mutations were all detected.
Fixed after it:

- `stil` no longer curtails solar. Curtailing is steering: it is in the plan and therefore in the maximum. Before, a
  battery that did nothing on a day with negative prices got a negative yield.
- Without a statement per market the actual day was costed with day-ahead sales while the `zonderDa` plan had none
  (a replayed plan scored 228%); `zonderDa` now costs the actual day without them too.
- `start.verschoven` and `start.gemetenSoc`: a measured start level that does not fit the day's trajectory is moved,
  and the tile says so.
- The tile keeps a complete result of the previous window (at most three quarters old) while the newest quarter has
  no closed imbalance price yet.

Known and left as they are (model questions for the maintainer):

- Without a power setting or Balans' figure the plan's power is the highest the battery actually used that day, so the
  maximum depends on what the battery did.
- Without a measured start level (the page per day) the assumed start, the middle of the feasible range, drives the
  maximum (a test day gave € 1.47, 2.52 and 3.56 for 5%, 52.5% and 100%).
- When the actual trajectory does not fit the capacity (`krap`), or the actual end cannot be reached with the power
  set, plan and actual end at different levels and the score is still shown.
- Power is rounded down to whole grid steps (97–98% at 48 kWh / 12 kW; much less for a small power on a large
  battery). The actual day is costed on gross flows within a quarter, the plan on net flows. Charging straight from
  the panels (DC) is treated as AC in the plan. From 2027 the six searches stay an approximation (at most 2.3% below a
  lower bound on 38 days). A negative import price does not make the plan switch off solar the house uses.

### Second round of 21-12-2026 (maintainer's answers and requests)

Decisions by the maintainer: the missed-trade amount stays all-in; one tile is fine; build the last 24 hours on the
plan page; prepare everything for the end of netting on 1 January; the double energy tax does not apply to this home
battery (read as: the battery tax correction applies, as Balans confirmed on 10-12-2026; `compare.ebCorrectie`
stays on by default); add a 2-year fixed contract to the comparison.

- Year change in the plan: `beOptimaal` takes `o.jaarOp` (`beJaarOp`) and then gives every quarter the rules of its
  own year (`jq`); the correction is counted over the quarters of the correction year only (`jc`), in `kosten` and in
  the bonus of `zoek`. `jaren` and `regelsEind` are returned. `beOptVenster` no longer refuses a window across
  1 January. A calendar day has one year, so the page per day is unchanged.
- Year change in the 24-hour tiles: `beDagTegelsReken` takes `regelsVan(quarter start)` and returns `allin` with the
  averages, extremes and charge costs converted per quarter (across the year change all-in is no longer one affine
  conversion: the highest bare export price need not be the highest all-in one). `beDagTegelsToon` shows those when
  the switch is on. This closes the note at the top of this section; `tests/dag-tegels.cjs` covers it.
- "Inkoopprijs verkochte stroom" all-in from 2027 with the correction on: (average import price − k × the energy tax
  under the correction) / rte, k = min(factor × rte, 1), as in the break-even spread; the energy tax is averaged over
  all import of the window, so only the 2027 share counts on 1 January. "Handelswinst" follows from it.
- Start level per day: the Coulomb module keeps its samples `[t, s, bo]` for 30 days in IndexedDB
  `be-own-energy-soc-v1` (store `installations`, one record per installation; seen live 21-12-2026: 417,000 samples,
  18 days, about one per four seconds). The plan page reads the state of charge nearest each midnight (at most five
  minutes away) once per ten minutes (`haalSoc`) and passes it to `beOptDag` (ninth argument). The open aborts the
  upgrade transaction, so it never creates the database. Without a sample the start is derived as before. Balans'
  own figure for this installation: 48.2 kWh and 12 kW (`be_accu_balans_v1`), so the power fallback "highest of the
  day" does not apply there.
- Plan page: "Afgelopen 24 uur" is the last choice in the list and the default (`dag === 'nu'`): `haalVenster` asks
  the history through the hub and takes Actueel's quarter rows when Actueel is the page underneath, otherwise the
  price list once; `beOptVenster` computes; a new quarter computes again. `beOptVensterTaal` rewrites the fixed
  phrases about "deze dag" and midnight for a window result and adds a line under the day choice; the time axis ends
  at the window's end. `tests/venster-plan.cjs` checks that no day wording is left.
- Fixed contract, 2 years: `vastBron: 'acm2'` with `BE_VAST_ACM2`, the ACM series "Vast ≥ 2 jaar" (the median of all
  fixed offers of two years or longer; ACM does not split it further), read on 21-12-2026 the same way: 2025 from
  the tooltips (June 2025 lies under the 0.27 points of two other series and was taken as 0.27), 2026 with the third
  decimal from the chart, each point checked against its tooltip (June 2026 from the tooltip only). The contract is
  renewed every two years from the start date (`beOvVastAcm(dag, bron)`). The comparison shows one line with what
  the other term would have cost (`altVast`).
- Not modelled, told to the maintainer: the grid connection's own limit. On imbalance the plan lets the grid deliver
  the house's use on top of the battery's 12 kW.
- Small spikes in the plan (reported by the maintainer, 21-12-2026: "discharging to day-ahead with very little
  power"). Looked at live for 16-12-2026: the plan showed quarters such as "0.2 kWh discharged, 0.1 kWh to the grid on
  day-ahead". Cause: the battery content counts in steps (`d`, 0.11 kWh at 48.2 kWh), so living from the battery took
  one step more than the house needed and the rest (under 0.1 kWh) was sold; the chart drew the whole discharge as
  "to the grid". A real inverter follows the house exactly. Now `stroom` marks such a step (`spil`: discharging for
  the house with less than one step left over, or charging solar surplus with less than one step from the grid) and
  `zoek` skips it: the plan rounds down and takes the rest from the grid. And a discharge only counts as
  `net-ontladen` when at least half of it reaches the grid. On 40 synthetic days (48.2 kWh, 12 kW) the spills went
  from 731 quarters to none, small "to the grid" bars from 644 to 77, and the maximum fell by 0.9%. Left as they
  are, because they follow from the model: one partial quarter where the battery runs full or empty (for example
  2.5 kWh sold at 94% because one cheap quarter can buy back no more), and selling on day-ahead in one quarter and
  buying on imbalance in the next (the maintainer's own rule of 13-12-2026).
- Third review (an agent without context, on the second round). Fixed: the all-in tiles "Hoogste exportprijs" and
  "Laagste inkoopprijs" were converted twice (new `tests/dag-tegels-dom.cjs`, a small fake page, fails without the
  fix: € 0.742 where € 0.539 belongs); the correction is counted per year in which it applies (a window from 2027
  into 2028 used only 2027); `beOptVensterMarkt` reports a volume without a price as incomplete; the tile only shows
  a plan of the installation in view that is less than an hour old, its key holds the settings and whether Actueel's
  price rows were there, and it computes at most once a minute while something is missing; on the plan page the
  window belongs to an installation and to the settings (it recomputes from the measurements it kept), the previous
  window stays in view until the new one is there, and off Actueel the price rows get Actueel's filter; the texts
  name the rules of both years in a window across the year change; a window ending at midnight says 24:00.
  Left: off Actueel the price rows do not pass through the archive (`beVerwerkBron`) as Actueel's own do.
- Seen live on 21-12-2026 with the test build (hub status version 16): the all-in tiles for highest export and lowest
  import showed the same values as under 7.8 that morning (€ 0.357 and € 0.245); "Met of zonder accu" used the ACM
  median of November 2026 (€ 0.348, supply € 0.2372) for the contract year from 4-11-2026 and named what 2 years
  fixed would have cost; the plan page opened on "Afgelopen 24 uur", and 16-12-2026 showed "lading om middernacht 55%
  (gemeten)", no discharge to the grid below 0.6 kWh and no minimum-charge line.
- Found in that check: the stored history had an hour without samples (07:00–08:00) inside a range booked as
  covered, while Balans had those samples; the tile "Gemiste handel" and the 24-hour view said the measurements were
  incomplete, and the other tiles had silently worked with an hour less. A leftover of the empty-delta rule of 7.8.
  `controleer(w)` now splits restored coverage wherever two samples are more than ten minutes apart (`GAT`), so the
  next own request fetches the hole; a restored range without any sample is dropped (hub status version 17,
  `tests/historie-bron.cjs` case 27). With a real gap at the source this costs one own request per page load while
  the gap is inside the window. Not yet seen live with version 17.
- Postponed by the maintainer (21-12-2026): a second plan mode "maximum earnings" next to "start and end as actual".
  Note for then: a free end level simply empties the battery; the round-trip plan (`rond`) is already computed.
- Seen live with hub status version 17 (21-12-2026, around 14:15): after loading, one own request filled the hole and
  the coverage was one piece of 26 hours; day total 21.5 kWh without "~"; the tile showed "€ 0,85 (7% van € 0,92
  gehaald)" for the 24 hours up to 14:00 (plan 32.3 kWh charged and 33.3 kWh discharged to the grid, cost € 0.64;
  actual 23.2 and 18.9 kWh, cost € 1.49; without selling on day-ahead maximum € 0.88, missed € 0.67; charge 94% at
  the start, 33% at the end); the plan page opened on "Afgelopen 24 uur" with the same figures, a time axis from
  14:00 to 14:00 and no day wording. Not seen live: a window across the year change, the limit path of the hub, the
  2-year choice selected in the settings dialog, and anything on a phone.

### Losses in three parts (maintainer's request, 21-12-2026)

- The maintainer asked whether taking 85% on what was charged is enough, or whether import and export each need
  their share, plus standby. Until 7.8 the tile "Verliezen" and the popup line "Omvormerverlies" took (100% − rte) of
  what the battery charged in the period: the whole round-trip loss, booked at charging. Over a full cycle that is
  right; per day or per 24 hours it is not (on 21-12-2026 the battery went from 94% to 33%, and the discharge losses
  of energy charged the day before were nowhere). The 15% was also applied to the battery counter (after the
  charging loss), and standby was missing although `rte` is defined without it.
- `beVerliesDelen(laadDc, ontDc, uren, model)`: charging loses laadDc × (1/e − 1); discharging loses
  ontDc × (1/ρ − e) (the battery itself plus the conversion); standby is idle × hours. Charging and discharging the
  same energy together give exactly 1 − rte. One way that is √0.85 = 92.2% on average; in the model 93.9% per
  direction for the inverter and 96.5% for the battery.
- Tile (last 24 hours): `beDagTegelsVerlies(acc, model, aan, inkoopprijs)`; `beDagTegelsReken` now also keeps
  `ontKwh`. Charging and discharging loss at the average charge price (the average import price when nothing was
  charged), standby at the average import price. The title lost its percentage; the (i) gives the three parts.
- Popup of "Resultaat vandaag" (since midnight): "Verliezen omvormer en accu" with sub-lines "bij laden", "bij
  ontladen" and "stilstand", all at the import price of the line Import, then the break-even spread as before.
- Not changed: Resultaten (`beVerliesResultaten`, whole months and years) still takes (100% − rte) of the charge,
  without standby; "Inkoopprijs verkochte stroom" and "Handelswinst" divide by rte, which is right for energy that
  went in and out.
- Standby of the Deye SUN-12K-SG04LP3-EU, checked 21-12-2026: no manufacturer figure found (datasheets list none);
  owners on akkudoktor.net report 80–85 W with a battery connected, 120–150 W with a current clamp and 30–45 W
  without battery; the lab thread of April 2025 gave 72–77 W. On the maintainer's installation the battery is almost
  never idle (one sample in 25 hours), so standby was estimated from the loss while discharging without solar
  (battery power minus what reached house and grid): median 84 W at 0.5–1 kW, 88 W at 1–2 kW (1,273 samples), 124 W at
  2–4 kW and 449 W at 4–12 kW; roughly 70 W of it does not grow with power. The default of 75 W fits. At 11–12 kW
  the same samples gave 7% loss while charging and 3.7% while discharging at the inverter: the inverter does not
  split the loss evenly, the model does. One day of data, the inverter's own meters.
- Seen live with hub status version 18 (21-12-2026, about 14:45). Tile "Verliezen": € 2,44 (8,2 kWh): charging 1.5 kWh
  (23.8 kWh from grid and solar gave 22.3 kWh in the battery), discharging 5.0 kWh (the battery gave off 50.8 kWh),
  standby 1.8 kWh; under 7.8 the same tile showed 3.0 to 3.3 kWh that day. Popup of "Resultaat vandaag": "Verliezen
  omvormer en accu 4,4 kWh × € 0,293 = € 1,29" with 1.2 kWh at charging, 2.1 kWh at discharging and 1.1 kWh standby.
  The parts are rounded separately, so they can differ from the total by 0.1 kWh.
- "Met of zonder accu", what the amounts rest on (maintainer's request, 21-12-2026, after asking whether standby,
  the 85% and the contract start are in it): each tile has a third line (with battery: what was paid, losses
  included; fixed: `beOvVastKort`, the term, when it was taken out and at what rate, or the own rate; dynamic: the
  day-ahead price plus surcharge), a line under the tiles says how "without battery" is determined (the inverter's
  measurement, or grid minus battery minus the loss model with its watts and percentage), and the table of today
  names the fixed contract in its row and the loss model in its explanation. Hub status version 19.
- Both fixed terms side by side (maintainer's request, 21-12-2026: "also 2 years fixed in that table"): with an ACM
  rate chosen, the table of today has a row for 1 year fixed and one for 2 years or longer, each with its own
  "Met accu ten opzichte van …", and the tiles have one for each (`za-vier`, four across from 1000 px), always 1 year
  first. `beOvVastAnder(settings)` gives the settings with the other term; the second amount is the same import and
  export at that contract's rate. The chosen term still drives the chart, the build-up and the table per day; a line
  says so. The separate sentence about the other term is gone. With an own rate there is one row and one tile, as
  before. Hub status version 20.

## 22-12-2026: tiles on opening, tile "Opslag Balans", dice EMS, audit

Hub status version 21. Tests: `tests/historie-bron.cjs` (cases 28–29), `tests/dag-tegels.cjs`,
`tests/dag-tegels-dom.cjs`, `tests/dobbel-ems.cjs`, `tests/omvormerverlies.cjs`.

- Measured live on opening Actueel with version 20: the plugin's tiles came 30 s after the script started. Cause, both
  in `BEHistorie`:
  1. the 30 s between two own requests (`EIGEN_TUSSENTIJD`) still applied without the limit. The day result asked
     first, the tiles then needed an older begin, waited past `MAX_WACHT`, got a 429 and only succeeded on their next
     attempt 15 s later;
  2. on Actueel the first own request only fetched the whole window when the memory had nothing for the first
     caller's begin. With an old stored piece it fetched from there, and the tiles (24 h and a quarter) needed a second
     request.
  Now: without the limit 2 s between own requests (`EIGEN_KORT`), 30 s only while the limit holds; on Actueel an own
  request always starts from `t − VENSTER` (or from the end of the stored piece that covers it).
- The last tile results are kept in `localStorage` (`be_dagtegels_v1`, under 4 kB: the result of `beDagTegelsReken`
  and the three texts of "Gemiste handel"), per installation and settings. A next page shows them at once: the tiles
  when their 24 hours ended at most 15 minutes ago (`BE_DAGTEGEL_OUD`), "Gemiste handel" up to an hour. Until there is
  a result, the plugin's own tiles show "…" in a fixed order (`verlies`, `opslag`, `handel`, `gemist`). The main path
  repeats every 15 s until one fresh complete result came in (`beDagTegels.vers`), then every minute.
- Tile "Opslag Balans" (`beDagTegelsOpslag`): the € 0,02 per kWh on all import and export of the 24 hours, per quarter
  as `beAllin` has it (incl. VAT; from 2027 export without VAT), bare without VAT. Not an extra cost: all-in it is
  already inside the other tiles' prices; the explanation says so.
- Dice EMS on "Beste plan achteraf" (`beOptDobbel`, `beOptDobbelHtml`, collapsed section `za-opt-dobbel`): a die per
  quarter, 1 = charge at full power, 6 = discharge at full power, 3 = battery idle and house from the grid. The
  maintainer said "2 and 4: do nothing" and did not name 5; the builder read "do nothing" as "no command, the battery
  follows the house" and treats 5 the same. The maintainer confirmed this reading on 22-12-2026. `BE_DOBBEL` is the
  only place it lives. Everything at the imbalance price, same loss model and year rules as the plan (the result of
  `beOptimaal` now carries `verlies {e, rho, idle}`), end charge settled at the mean imbalance import price. 1,000
  throws from a seed (default: the window start, so the same day shows the same throw; "Gooi opnieuw" takes a new one).
- Audit by three agents (prices, loss model, storage). Fixed from it:
  - tile `acc` sums split a sample pair at the zero crossing (as `actueelTelDagEnergie` and `beOvVandaag` do);
  - popup standby counts the measured hours (`battery.ms`), as the tile does;
  - the Actueel footnote (`actueelNootAllin`) and the tiles' explanation follow the year rules (the footnote had
    € 0,11085 fixed; from 2027 it also says how export counts);
  - the help text of the efficiency field no longer says the popup takes 100% − rte.
- Open after the audit, not changed:
  - solar charged directly on DC is treated three ways (tile and popup: with inverter loss; "Met of zonder accu":
    lossless with a credit; optimizer: as AC). Equal without direct solar;
  - the correction thuisbatterij has three periods: Financieel per month, popup, day status and optimizer per day or
    24 hours, the tile "Inkoopprijs verkochte stroom" per bought kWh with all export counted as battery power. The sum
    of daily volumes can be below the monthly one;
  - share k of the correction is capped at 1 in `beVerlies` and `beDagTegelsVerkocht`; on DC counters the cap is `e`.
    Equal at 85%, different above about 85.7% or with a factor above 1.1;
  - `beVerlies` stand `'balans'` (Resultaten) treats Balans' 2027 export amounts as VAT-free, `naarIncl`, `boek` and
    `beOvCalculate` as VAT-inclusive. Check against what Balans shows in January 2027;
  - efficiency above 96.5% clamps `e` to 1, so features that use `e` take 96.5% and features that use `rte` take the
    setting. A test allows 100 on purpose (`za-rte = 100 mag`);
  - bare "Inkoopprijs verkochte stroom" and "Handelswinst" leave out the tax on lost kWh, so bare profit turns
    positive earlier than the break-even spread says;
  - `beOptVensterMarkt` differs from `actueelProjectieBereken` in planned quarters (no 0.02 kWh threshold, an unknown
    price above the plan at the imbalance price, `carried` rows skipped);
  - `monthDetail` shows "Opslag verkoop × € 0,02000" where 2027 amounts hold 0.02 / 1.21; totals are right.

### Coulomb counter: no full rewrite and recalculation per poll (22-12-2026)

Maintainer's go on 22-12-2026, after the storage audit. Measured live in the maintainer's browser: the record in
IndexedDB `be-own-energy-soc-v1` held 421,616 rows (9.7 MB as JSON); every 15 s poll read it, merged it through a Map,
wrote it back and recalculated all points. Main-thread stalls of 0.5 to 1.35 s per poll on a desktop, the `put` alone
0.5 s. In node at that size: 1.7 to 2.6 s per poll before, 6 to 10 ms after, same final SoC.

- `calculate(rows, settings, manual, resume)` in `src/coulomb-core-beta.js`: with `resume = {points, gaps, events}` it
  continues after the last of those points. Every point already carried the full running state (`soc`, `input`,
  `output`, the Ah sums, `uncertain`, `lowState`, `highState`, `boundaryState.lastRaw`, `reference`), so nothing was
  added to a point. With `resume` the rows are not cleaned again: the caller passes valid, unique, ascending rows.
- `compute()` in `src/coulomb-beta.js` finds how many leading rows equal those of the previous calculation and
  resumes there. It starts over when the settings or the manual anchors changed, when the first row changed (pruning)
  or when the previous points do not match the rows one to one.
- `persist(incoming, anchor, force)` merges a poll in memory (`mergeTail`: only from the first incoming timestamp)
  and writes IndexedDB at most once per `STORE_MS` (10 minutes), plus when the tab is hidden, on `pagehide`, for a
  manual anchor and with `force`. The write still reads the stored record first and merges it (`mergeSorted`, one
  pass), so a second tab's rows are adopted at each write instead of at each poll. Pruning after 30 days still
  happens at a write.
- Changed rule: on the same timestamp the row in memory now wins over the stored one. Before, the stored row won
  over memory and the incoming row over both; since incoming rows now reach memory first and the write comes later,
  the old order would undo a correction. `tests/coulomb-work.cjs` was adapted to the new write moments.
- Rows not written yet are fetched again after a reload: the source keeps about 25 hours and a poll starts five
  minutes before the last stored sample. They are lost only if the dashboard stays closed longer than that, when
  there is a gap anyway.
- Readers of the store see it up to 10 minutes late: the plan page's `haalSoc` (SoC at midnight of earlier days).
- Not changed: the first calculation after loading still walks all rows (about 1.5 s in node at this size), and one
  write still serializes the whole record (0.5 to 1 s, now every 10 minutes or in a hidden tab). Splitting the record
  per day would fix both and needs a new store version.
- Tests: `tests/coulomb-incremental.cjs` (resume equals a full calculation at random split points over 40 synthetic
  series; the module after every poll equals a full merge and a full calculation; writes only when due; pruning; an
  unsorted stored record; no IndexedDB). Eleven deliberate faults in the new code were each caught by it or by
  `tests/coulomb-work.cjs`.
- `extension/chrome/content.js` was reset to HEAD and synced again with `sync-extension` (99 of 111 hunks; the 12
  refused ones are the parts that live in `afrr-market.js`, `epex.js` and `epex-bridge.js`, which were already edited
  by hand); `extension/firefox/` was regenerated by the same command.
- Seen live with hub status version 21 (22-12-2026, about 10:30), on the maintainer's installation:
  - the plugin's tiles were filled 2 s after the page's first history request, with one own request for 24.4 hours
    (119 ms); with version 20 this took 30 s. The four own tiles stood there with "…" until then;
  - in 78 s after loading the Coulomb counter did no IndexedDB read or write, and no task ran longer than 110 ms
    after the first seconds (version 20: 0.5 to 1.35 s per poll). A write when the tab was hidden took a 10 to 26 ms
    read and a 0.35 to 1.05 s `put` of 422,900 rows;
  - what remains each second is Balans' own `updateDataEverySecond`: `battery-chart.update` takes about 70 ms; the
    plugin's chart hooks together take under 3 ms per update;
  - on this installation the Coulomb counter has no capacity set ("Kies de rekencapaciteit"), so nothing is
    calculated there; the stalls of version 20 were the reading and rewriting alone. The incremental calculation is
    covered by the tests only.
- After that check: a write for a hidden tab happens at most once a minute (the check itself hid the tab every
  minute and showed a write each time); on `pagehide` always. The tile "Gemiste handel" no longer shows a negative
  percentage when the real steering did worse than an idle battery ("-30% van € 0,98 gehaald"): it says what it cost
  and what was attainable.
- Found live with that build (22-12-2026, about 10:45): the plan page and the tile "Gemiste handel" gave different
  actual costs for the same 24 hours (to 10:30): € 13,03 against € 12,41, with the same plan (€ 11,17). The page had
  calculated right after loading, when `actueelRijen` held only a few quarters; the other hours counted at the plan's
  prices (`onbekendKwh`), and because `markt` was not null the result counted as final. The tile had the same weakness
  (its key only looked at `actueelRijen.length > 0`). Fixed, hub status version 22:
  - `beOptVensterHeel(r)`: final only when the prices Actueel showed are known for every quarter
    (`marktVolledig !== false`); page and tile keep retrying until then, at most once a minute;
  - `beOptVensterWacht(r)`: more than a tenth of the exchanged energy has no such price. The tile then shows nothing
    new and retries every 15 s, at most eight times; after that it shows the result and says what is missing. Such a
    result is not stored in `be_dagtegels_v1`;
  - `beOptRijenGenoeg`: the page uses `actueelRijen` only when it covers the window (two quarters may be missing),
    otherwise it reads the price list itself (96 of 96 quarters live).
- A real steering that did worse than an idle battery: the page now says 0% and what it cost, not "−95% van het
  maximum gehaald"; the dice section says "duurder dan niets doen" instead of "−467% van het maximum".
- Dice EMS seen live the same time: section, four tiles, "Gooi opnieuw", both charts and the explanation are there.
- Hub status version 23 (22-12-2026, about 12:20). Seen live with version 22: plan page and tile gave the same amounts
  over the same 24 hours. Also seen: opened directly on `#beste-plan`, the page said "metingen niet compleet" for two
  minutes, although the memory covered the window completely; the second attempt then succeeded. A reload could not
  repeat it, so the cause of that first failure is not known (a refused request and one from a hidden tab both look
  like this). Two faults in the page made it visible: any failed request was reported as incomplete measurements, and
  the next attempt came after one to two minutes. Now `haalVenster` retries three times, ten seconds apart
  (`BE_PLAN_HERKANS`), shows "worden opgehaald" meanwhile, keeps an earlier result with its own times, names the real
  reason afterwards, and looks again when a hidden tab becomes visible. Test: `tests/plan-pagina-ophalen.cjs` (runs the
  real page code on its own clock; five deliberate faults were each caught).

### Review of the whole 7.9 change before the release (22-12-2026, two agents without context)

Hub status version 24. Every finding was checked in the code first; each fix has a test, and undoing the fix makes that
test fail (`tests/plan-pagina-ophalen.cjs`, `dag-tegels-dom.cjs`, `venster-plan.cjs`, `financial-zonder-accu.cjs`,
`accu-opgave.cjs`).

- The 24-hour window of the plan page and of the tile "Gemiste handel" ends at the last quarter with a known imbalance
  price (`beOptVensterEind`, at most two quarters back). Before, the page lost its result for the first minutes of
  every quarter, with the advice to enter a TenneT key, because that price only arrives about 3.5 minutes later.
- An incomplete first result no longer replaces or erases the stored tile "Gemiste handel" (`beDagTegelsPlanOud`).
- A day that could not be stored (localStorage full) was requested again without end (97 requests in two minutes in
  the reviewer's test). The copy in memory now goes first, and a day is refreshed once per page load (`herhaald`).
- `forecast_api` (battery capacity) is asked again five minutes after a failed request; it used to be asked once.
- Requests of the plan page fail after 20 seconds without an answer (`binnenTijd`); a hanging one blocked all days.
- `planWens` allows 33 days: 32 days plus the hour of the change to winter time was refused.
- Financieel, from 2027: the forecast calculated past days without the quarter data and so with another correction
  thuisbatterij than the known balance; `beOvForecastLines` added that difference to the expected final balance.
  `beOvForecast` now gets the same quarter cache.
- Financieel, from 2027: a provisional day (own cache) has no battery counters; its zeros counted as "not charged",
  labeled as an estimate that is too high. Now `corrBron` 'onbekend' and a line in the explanation. Open: storing
  `beOvVandaag().corr` with the provisional day would give these one or two days their correction at once.
- With the method 'omvormer', samples without battery power could count as covered in `beOptVenster`; more than five
  minutes of them now falls back to the method 'net' or gives no result.
- Not changed: the losses in the popup and the tile are amount × shown price, without the energy tax that the
  correction gives back on lost energy from 2027. The explanation says so, all-in with the correction on.

### After the review: tile layout and the clock over midnight (22-12-2026)

- Hub status version 25. The tile "Gemiste handel" wrapped ("kostte € 0,61; € 0,84 was haalbaar") and pushed the values
  of its row down, because Balans puts the value at the bottom of a tile (`justify-content: space-between`, seen live).
  The text is now "(€ 0,84 haalbaar)"; what the steering cost is in the explanation. The values also stay at the top when
  a tile does wrap (narrow screen).
- `tests/jaarwissel-klok.cjs`: the same loaded code with the clock running over midnight into 2027, with the settings
  the page script received in 2026. Script, chart and bid line switch per quarter without a reload, and the battery
  correction turns itself on.
- The plan page goes back 31 days by choice (`BE_PLAN_TERUG`). The limits further out: imbalance prices are kept for 60
  days, `planWens` refuses anything older than 62 days, and the measured charge at midnight goes back 30 days (older
  days use the estimate). A day takes about 6 kB of localStorage.

### Second review of the whole change (22-12-2026, four agents without context, one part each)

Hub status version 26. Parts: the year change across the whole script, Actueel (hub, tiles, popup, Coulomb counter),
Financieel (`beOv*`, settings) and the plan (optimizer, dice, page, settlement prices). No fault was found in the core
year rules, the correction arithmetic, the fixed-contract lookup, the energy balance of the plan (260 random days) or
the incremental Coulomb counter (equal to a full calculation in 8,537 polls). Fixed, each with a test that fails when
the fix is undone (`scratchpad` mutation run, 18 of 18):

- Fact(uur)checker (`model`): netting only over the days up to 31-12-2026, against the import of those days; import
  from 2027 is fully taxable, in its own year (`tijdKwh`, `werkelijkKwh`). Before, an invoice with 2027 days was
  netted as a whole and a correct invoice came out as unfavourable. The battery correction is not in the checker, and
  whether Balans bills the surcharge on 2027 export without VAT is not checked there either: no invoice with 2027 lines
  has been seen. Test: `tests/factuur-saldering.cjs`.
- Plan page, 24 hours: an earlier result stays at most three quarters when later windows keep failing (it stayed for
  hours without a warning). A day that met HTTP 429 or the shared pause is retried by itself after the pause
  (`pauzeer`), and a pause no longer uses up the one refresh per page load. The fetch status is kept per installation
  (`haalId`).
- Settlement prices (`src/afrr-market.js`): a chunk fetched long after the day only counts as final when the cache
  holds at least one official price of that day; otherwise it is asked again after six hours (an empty or partial
  answer used to block the day for 62 days). A price write that fails (storage full) is reported
  (`poging.opslag`), and a status that cannot be stored is kept in memory (`planStatusGeheugen`), so no request per
  minute follows. `poging.open` tells the page that the chunk reached "now", so the 24-hour window gets the right text.
- Tiles: the result carries its installation (`uitKlant`); a result restored for the previously viewed installation is
  dropped when `KLANT` is corrected, and is not stored under the new one. The fallback on Balans' rounded price is not
  shown while the 24 hours span the year change (one conversion cannot serve two years).
- Texts from 2027: Financieel month detail, chart tooltip and the "Met of zonder accu" build-up name the battery
  correction instead of netting; "Met accu betaald" says how much correction is in it; the tariff chart note, the
  price label tooltip and the badge on a planned export block no longer say "incl. btw" for export. The popup shows
  the correction rate with four decimals (€ 0,1065), so that kWh × rate gives the amount next to it.
- `beOvRteTekst`: the efficiency as text, rounded first (0.57 × 100 % 1 is not 0 in floating point and gave "57,0%");
  "Met of zonder accu" no longer rounds 87.5% to 88% (`vg.model.rte` now has one decimal).

Found and not fixed; decide before or after the release:

- The plan moves battery content in whole steps (at 48.2 kWh and 12 kW about 0.1 kWh per quarter, 415 W). It cannot
  follow a small house load from the battery. Until 2027 the leftover sells at nearly the import price; from 2027
  export earns about € 0.19 less, and a battery that only follows the house then beats the "maximum" (196% and 229% in
  the reviewer's flat-price days; no case on 260 trading-driven days). The page text says so from 2027. A real fix
  needs a plan that can follow the house exactly (continuous content with interpolation, or a finer grid).
- The dice is not on the same scale as the real steering: a throw's end charge is settled at the mean import price,
  the real steering against the plan that ends at the same charge (up to € 3.61 difference on a maximum of € 12–13).
- Financieel forecast rows get no battery correction; with a trading battery that also trips the 10,000 kWh check and
  makes the forecast "Nog onbekend". The known balance has the same limit: above 10,000 taxable kWh per contract year
  the energy tax is unknown (the next bracket is not implemented). Without netting an installation that imports about
  46 kWh a day passes that limit in the second half of 2027.
- The monthly correction from the quarter cache takes `min(gi, bc)` per quarter, while the battery counters of
  results-v2 run minutes behind the grid meter (7.6). In the reviewer's simulation with a six-minute lag the volume
  came out at 60 to 96% of the true one. Not measured live; the popup uses raw samples and is not affected.
- The correction of the calendar month that contains the contract anniversary depends on whether the whole month or
  only the contract year is loaded (first in November 2027 with a start on 4 November).
- Break-even markers in the tariff chart sum the quarter results without the correction that the bar adds.
- Coulomb counter with two tabs: a manual anchor or prune checkpoint reaches the other tab at its next write (up to
  ten minutes; before 7.9 within 15 s), and two tabs holding different values for one timestamp do not converge.
- The day view of the plan page reruns the whole search on every redraw (170 ms under 2027 rules in node).
- The Resultaten loss column takes the year from `data-period`; the form of that attribute is not recorded and the
  DOM function has no test.

Tests added or repaired in the same round (by the reviewers, each shown to fail under its fault):

- `tests/financial-zonder-accu.cjs` and `tests/instellingen-formulier.cjs`: the day status subtracts the correction and
  uses `corrFactor`; the 10,000 kWh check counts import after the correction (also across New Year; the December row
  turning unknown too is the documented 7.6 limit, pinned there); the dialog fields `za-corr`, `za-corrfactor`,
  `za-accukwh`, `za-accukw`, `za-accumin` end to end; a stored `ebCorrectie: false` survives loading. Six faults that
  passed every test before are now caught. An empty factor blocks saving even with the correction switched off; that is
  not pinned.
- `tests/historie-bron.cjs`: case 21 (no priority and no counter without the limit) and case 25 (an answer to a cursor
  request without `replaceFrom` wipes nothing; it does extend coverage that is at most 100 s old, the empty-delta
  rule) now test what they claim; case 27 covers the tail rule of `controleer`.
- `tests/coulomb-incremental.cjs`: part A also in Ah mode with the voltage profile; the hidden-tab path goes through
  `store()` and its listeners; a failed write leaves `storedAt` as it was. Known from writing them: the once-a-minute
  rule of `store()` also counts from the start-up read, so a tab hidden within the first minute does not write
  (`pagehide` does).
- `tests/afrr-market.cjs` and `tests/afrr-market-dom.mjs` fail on the missing module `fake-indexeddb`, in 7.8 as well;
  the changes to `src/afrr-market.js` are covered by `tests/plan-verrekenprijzen.cjs`.

### Third review, on the day before the year change (31-12-2026, three agents without context)

Hub status version 27. Parts: the year change on the real clock, the upgrade from 7.8 and installations unlike the
maintainer's, and the extension against the userscript plus the release step. No wrong amount was found at or after
midnight, the mirrors were equal and a release run in a throwaway worktree produced correct files. Looked up the same
day: energy tax 2027 € 0.08802 and tax credit € 519.58 excl. VAT match the table in the Ministry of Finance's
"Eindejaarsbericht 2027"; the decree on the battery correction (Staatscourant 2026, 41157, in force 1-1-2027) names
no calculation rule, period or loss factor: the supplier proposes a method to the tax office, so `corrFactor` 1.10 and
the monthly period remain assumptions. Fixed, each with a test that fails when the fix is undone:

- Extension only: `src/afrr-background.js` refused every settlement-price request longer than 24 hours, so the request
  of "Beste plan achteraf" (27 days) never reached TenneT in Chrome, Edge and Firefox, and each refusal put the shared
  settlement planner into back-off. The limit is 28 days now, and the end may lie one hour past now (the margin
  `settlementPath` adds; the regular request for a quarter that just ended was refused too, since 7.2). Not tried in a
  real browser. Test: `tests/afrr-extension.cjs`, with ranges built by the real `planWens` and `settlementPath`.
- Tile "Gemiste handel": with the battery correction `beOptimaal` runs twelve searches instead of two (about 0.4 s
  instead of 0.1 s for 48 kWh / 12 kW in node). The tile no longer searches when an imbalance price is missing
  (`alleenHeel` in `beOptVenster` returns `reden: 'onbalans'`; same text as before), does not search again for an
  unfinished plan while measurements, prices and battery are unchanged (`beDagTegelsPlanTeken`), and recalculates at
  once when the day-ahead prices or Balans' battery figure arrive (`beDagTegelsPlanOpnieuw`; seen live: the tile stayed
  on "—" for over a minute after nine days without the dashboard). One search per quarter remains.
- `beOptBalansAccu`: Balans' battery figure is kept in memory for the page load when browser storage is full (it was
  dropped and not asked again), and a power above 100 kW counts as unknown (a figure in watts made one search take
  tens of seconds).
- Texts on 1 January 2027, when quarters of both years are on screen: the tile explanations, the Actueel footnote
  and the tariff chart note add that quarters before 1 January count with the rules of 2026 (`beJaarWisselTekst`).
  The label tooltip (`nieuwTitel`) does not.

Open, not fixed:

- The Fact(uur)checker and Financieel read Balans' export amount from 2027 differently: both ask `results-v2-api`
  with `include_vat=1`; Financieel divides export by 1.21, the checker takes it as invoiced. One of them is 21% off on
  export; which one is known once the API returns a 2027 day or a 2027 invoice exists.
- Other installations: the three own tiles show "…" while less than 90% of the 24 hours is measured (a new
  installation, an inverter offline for hours); without battery counters Financieel keeps saying that provisional
  days get their correction later, and "Gemiste handel" stays on "—"; with method "omvormer" samples without `po`
  inside a quarter count towards coverage but not towards the sums.
- A browser in another time zone: the popup of "Resultaat vandaag" takes the year for the correction from local
  midnight.
- Seen live on 31-12-2026: TenneT answered every `live` request with HTTP 429 (Retry-After one second), five times
  in a row; the shared budget then blocks the settlement requests as well, so the plan page could not fill the days
  the dashboard had been closed. Same code as 7.8; cause not found (another user of the key, or TenneT). The plan
  page only says that the planner waits, not why.
