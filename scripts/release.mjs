#!/usr/bin/env node
// Release- en testhulp voor Balansenergie All-in. Alleen Node en git nodig (de zip maakt `npx web-ext`).
//
//   node scripts/release.mjs test 7.5              -> dist/Balansenergie-All-in-7.5-test.user.js (niets in de repo wijzigt)
//   node scripts/release.mjs firefox               -> extension/firefox/ opnieuw afleiden uit extension/chrome/ (eigen manifest)
//   node scripts/release.mjs sync-extension        -> past de nog niet gecommitte userscript-wijziging toe op de extensie
//   node scripts/release.mjs 7.4 7.5 "- regel"     -> versiestrings, meta, README, CHANGELOG, tests; zips in dist/ voor de GitHub Release
//
// Een release pas draaien na akkoord van de beheerder op het testbestand; daarna `node tests/stable-release.cjs`.
import { execFileSync, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import firefox from './firefox-manifest.cjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);
const USER = 'Balansenergie-All-in.user.js', META = 'Balansenergie-All-in.meta.js', EXT = 'extension/chrome/', FX = 'extension/firefox/';
const END = '// ==/UserScript==';
const ZIPS = ['BE_dashboard_chrome.zip', 'BE_dashboard_firefox.zip'];
const read = file => fs.readFileSync(file, 'utf8');
const write = (file, text) => fs.writeFileSync(file, text);
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const fail = message => { console.error('FOUT: ' + message); process.exit(1); };
const validVersion = v => /^\d+(\.\d+){1,3}$/.test(v || '');

function checkMirrors() {
  const full = read(USER);
  for (const file of ['src/bid.js', 'src/coulomb-beta.js', 'src/epex.js', 'src/soc-display-guard.js'])
    if (!full.includes(read(file))) fail(file + ' staat niet letterlijk in de userscript; werk de spiegel bij.');
  if (!full.endsWith(read('src/afrr-market.js'))) fail('de userscript eindigt niet op src/afrr-market.js.');
  if (!read(EXT + 'content.js').includes(read('src/coulomb-beta.js'))) fail(EXT + 'content.js loopt niet gelijk met de userscript (draai sync-extension).');
  // extension/firefox/ is een afgeleide: dezelfde bestanden, alleen een ander manifest.
  const expected = new Map(fs.readdirSync(EXT).map(file => [file, file === 'manifest.json' ? firefoxManifestText() : read(EXT + file)]));
  const actual = fs.existsSync(FX) ? fs.readdirSync(FX) : [];
  if (actual.length !== expected.size || actual.some(file => expected.get(file) !== read(FX + file)))
    fail('extension/firefox/ loopt niet gelijk met extension/chrome/ (draai: node scripts/release.mjs firefox).');
}
function firefoxManifestText() {
  return JSON.stringify(firefox.firefoxManifest(JSON.parse(read(EXT + 'manifest.json'))), null, 2) + '\n';
}

function syncExtension() {
  let diff = execFileSync('git', ['diff', 'HEAD', '--', USER], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (!diff.trim()) { console.log('Geen niet-gecommitte wijziging in de userscript.'); return; }
  // content.js heeft geen userscript-kop: hunks die in de kop beginnen (versie, URL's) slaan we over.
  const headerLines = read(USER).split(END)[0].split('\n').length;
  const [fileHeader, ...hunks] = diff.split(/^(?=@@ )/m);
  const kept = hunks.filter(hunk => Number(hunk.match(/^@@ -(\d+)/)[1]) > headerLines);
  if (!kept.length) { console.log('Alleen de userscript-kop is gewijzigd; content.js blijft gelijk.'); return; }
  diff = fileHeader.replaceAll('a/' + USER, 'a/' + EXT + 'content.js').replaceAll('b/' + USER, 'b/' + EXT + 'content.js') + kept.join('');
  // De regelnummers verschillen (content.js mist de userscript-kop en de GM-delen); git zoekt de context zelf op.
  // Delen die alleen in de userscript-wereld bestaan (GM, update-check) ontbreken in content.js: die hunks worden
  // geweigerd en hieronder getoond, de rest wordt toegepast.
  const rejects = EXT + 'content.js.rej';
  fs.rmSync(rejects, { force: true });
  try {
    execFileSync('git', ['apply', '--reject', '--whitespace=nowarn', '-'], { input: diff, stdio: ['pipe', 'ignore', 'ignore'] });
  } catch {
    if (!fs.existsSync(rejects)) fail('git apply mislukte zonder geweigerde hunks; controleer ' + EXT + 'content.js.');
  }
  const refused = fs.existsSync(rejects) ? read(rejects).split(/^(?=@@ )/m).filter(hunk => hunk.startsWith('@@ ')) : [];
  fs.rmSync(rejects, { force: true });
  firefoxBuild();
  console.log(EXT + 'content.js bijgewerkt (en extension/firefox/ opnieuw afgeleid): ' + (kept.length - refused.length) + ' van ' + kept.length + ' hunks toegepast.');
  for (const hunk of refused) {
    const changed = hunk.split('\n').filter(line => /^[+-]/.test(line)).slice(0, 2).map(line => line.slice(0, 110));
    console.log('NIET toegepast (loop na of dit alleen userscript-code is): ' + hunk.split('\n')[0] + '\n    ' + changed.join('\n    '));
  }
}

function testBuild(version) {
  if (!validVersion(version)) fail('geef de beoogde versie, bijvoorbeeld: test 7.5');
  const full = read(USER), current = full.match(/^\/\/ @version\s+(\S+)$/m)?.[1];
  if (!current) fail('@version niet gevonden.');
  fs.mkdirSync('dist', { recursive: true });
  const out = 'dist/Balansenergie-All-in-' + version + '-test.user.js';
  // Alleen de kop: Tampermonkey ziet het als dezelfde installatie (zelfde naam en namespace) met een nieuwere versie.
  write(out, full.replace(new RegExp('^(// @version\\s+)' + escape(current) + '$', 'm'), '$1' + version + '-test'));
  console.log(out + ' gemaakt (kop: @version ' + version + '-test, getoonde versie blijft ' + current + ').');
}

// extension/chrome/ is de bron. extension/firefox/ krijgt dezelfde bestanden met een eigen manifest;
// bewerk die map nooit met de hand.
function firefoxBuild() {
  fs.rmSync(FX, { recursive: true, force: true });
  fs.mkdirSync(FX, { recursive: true });
  for (const file of fs.readdirSync(EXT)) if (file !== 'manifest.json') fs.copyFileSync(EXT + file, FX + file);
  write(FX + 'manifest.json', firefoxManifestText());
  return FX.slice(0, -1);
}

function release(old, next, note) {
  if (!validVersion(old) || !validVersion(next) || !note) fail('gebruik: release.mjs <oud> <nieuw> "- changelogregel"');
  if (!read(USER).includes('@version      ' + old + '\n')) fail('de userscript staat niet op versie ' + old + '.');
  for (const file of ['afrr-market.js', 'tenergy.js']) fs.copyFileSync('src/' + file, EXT + file);
  firefoxBuild();
  checkMirrors();

  const pairs = [['@version      ' + old, '@version      ' + next], ["'" + old + "'", "'" + next + "'"],
    ['Instellingen v' + old, 'Instellingen v' + next], ['>' + old + '</small>', '>' + next + '</small>'],
    ["version:'" + old + "'", "version:'" + next + "'"], ['Dashboardversie: ' + old, 'Dashboardversie: ' + next],
    ['All-in ' + old + ' — MAIN', 'All-in ' + next + ' — MAIN'], ['"version": "' + old + '"', '"version": "' + next + '"']];
  for (const file of [USER, META, 'src/dashboard.js', 'src/financial-beta.js', 'src/coulomb-beta.js', 'src/afrr-market.js',
    EXT + 'content.js', EXT + 'afrr-market.js', EXT + 'manifest.json']) {
    let text = read(file), count = 0;
    // Niet gevolgd door een cijfer of punt: 7.4 mag 7.4.1 niet raken.
    for (const [a, b] of pairs) text = text.replace(new RegExp(escape(a) + '(?![\\d.])', 'g'), () => { count++; return b; });
    write(file, text);
    console.log(file + ': ' + count);
  }

  const full = read(USER);
  write(META, full.slice(0, full.indexOf(END) + END.length) + '\n');
  for (const file of ['tests/stable-release.cjs', 'tests/api-key-update.cjs'])
    write(file, read(file).replaceAll(old, next).replaceAll(old.replaceAll('.', '\\.'), next.replaceAll('.', '\\.')));

  const today = new Date(), months = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
  const date = today.getDate() + ' ' + months[today.getMonth()] + ' ' + today.getFullYear();
  // De README linkt naar de bijlagen van de nieuwste GitHub Release; alleen het versienummer verandert.
  write('README.md', read('README.md').replaceAll('versie ' + old + ' (stabiel)', 'versie ' + next + ' (stabiel)'));
  const log = read('CHANGELOG.md'), head = '# Changelog\n\n';
  if (!log.startsWith(head)) fail('CHANGELOG.md begint niet met "# Changelog".');
  write('CHANGELOG.md', head + '## ' + next + ' — ' + date + '\n\n' + note + '\n\n' + log.slice(head.length));

  firefoxBuild();
  checkMirrors();
  // De zips horen niet in de repo maar als bijlage bij de GitHub Release. De namen zijn vast (zonder versie),
  // zodat de README-links naar releases/latest/download/ bij elke versie blijven werken.
  // web-ext schrijft de bestandsnaam in kleine letters, vandaar het hernoemen.
  const built = 'web-ext-artifacts/be-dashboard.zip';
  fs.mkdirSync('dist', { recursive: true });
  for (const [source, zip] of [[EXT.slice(0, -1), ZIPS[0]], [FX.slice(0, -1), ZIPS[1]]]) {
    execSync('npx --yes web-ext build --source-dir ' + source + ' --artifacts-dir web-ext-artifacts --filename be-dashboard.zip --overwrite-dest', { stdio: 'inherit' });
    fs.rmSync('dist/' + zip, { force: true });
    fs.renameSync(built, 'dist/' + zip);
  }
  console.log('Klaar. Draai nu: node tests/stable-release.cjs');
  console.log('Na de push: maak op GitHub de release v' + next + ' (tag op main) en voeg dist/' + ZIPS[0] + ' en dist/' + ZIPS[1] + ' toe als bijlage.');
}

const [command, ...rest] = process.argv.slice(2);
if (command === 'test') testBuild(rest[0]);
else if (command === 'firefox') console.log(firefoxBuild() + '/ opnieuw afgeleid uit ' + EXT + '.');
else if (command === 'sync-extension') syncExtension();
else if (command === 'check') { checkMirrors(); console.log('Spiegels en extensie lopen gelijk.'); }
else release(command, rest[0], rest[1]);
