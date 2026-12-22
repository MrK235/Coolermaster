// Rauchtest der Oberfläche in einem echten Browser (Firefox, sonst Chromium, headless), ohne zusätzliche Abhängigkeiten.
// Startet einen eigenen kleinen Server, öffnet tests/smoke.html und wartet auf das per POST gemeldete Ergebnis.
// Ohne Firefox nimmt er Chromium/Chrome (auch über CHROMIUM=/pfad). Ohne Browser oder mit CM_KEIN_BROWSER=1 wird er übersprungen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { spawn, spawnSync } from 'node:child_process';
import { extname, join, normalize } from 'node:path';
import { tmpdir, homedir } from 'node:os';
import { existsSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const typen = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const firefox = process.env.FIREFOX || ['firefox', 'firefox-esr'].find(b => spawnSync('which', [b]).status === 0);
const chromium = firefox ? null : process.env.CHROMIUM || ['chromium', 'chromium-browser', 'google-chrome', '/opt/pw-browsers/chromium'].find(b => b.startsWith('/') ? existsSync(b) : spawnSync('which', [b]).status === 0);
// CM_BROWSER_PFLICHT=1 (CI): nie überspringen – ohne Browser schlägt der Test fehl
const pflicht = !!process.env.CM_BROWSER_PFLICHT;
const ueberspringen = pflicht ? false : process.env.CM_KEIN_BROWSER ? 'CM_KEIN_BROWSER gesetzt' : !firefox && !chromium ? 'weder Firefox noch Chromium gefunden' : false;

test('Oberfläche im Browser: Navigation, Spielstart, Zeitraffer, Abnahme', { skip: ueberspringen, timeout: 180000 }, async () => {
  assert.ok(firefox || chromium, 'kein Browser gefunden, aber CM_BROWSER_PFLICHT ist gesetzt');
  let melde;
  const ergebnis = new Promise(r => { melde = r; });
  const server = createServer(async (req, res) => {
    if (req.method === 'POST' && req.url === '/__ergebnis') {
      let body = ''; for await (const c of req) body += c;
      res.writeHead(204); res.end(); melde(JSON.parse(body)); return;
    }
    const pfad = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '');
    const datei = join(root, pfad || 'index.html');
    if (!datei.startsWith(root)) { res.writeHead(403); return res.end(); }
    try { const b = await readFile(datei); res.writeHead(200, { 'content-type': typen[extname(datei)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(b); }
    catch { res.writeHead(404); res.end(); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/tests/smoke.html`;

  // Eigenes, leeres Profil ohne Erststart-Dialoge. Snap-Firefox (z. B. GitHub-Runner) darf nicht in /tmp lesen,
  // dann liegt das Profil kurzzeitig im Home-Verzeichnis.
  const snap = !!firefox && realpathSync(spawnSync('which', [firefox]).stdout.toString().trim() || firefox).includes('/snap/');
  const profil = await mkdtemp(join(snap ? homedir() : tmpdir(), 'cm-ff-'));
  await writeFile(join(profil, 'user.js'), [
    'browser.shell.checkDefaultBrowser', 'datareporting.policy.dataSubmissionEnabled', 'toolkit.telemetry.enabled',
    'browser.aboutwelcome.enabled', 'app.update.enabled', 'browser.startup.homepage_override.mstone'
  ].map(p => `user_pref("${p}", ${p.endsWith('mstone') ? '"ignore"' : 'false'});`).join('\n'));
  const ff = firefox ? spawn(firefox, ['--headless', '--no-remote', '--profile', profil, url], { stdio: 'ignore' })
    : spawn(chromium, ['--headless', '--no-sandbox', '--disable-gpu', '--no-first-run', '--disable-background-networking', '--disable-component-update', '--disable-sync', `--user-data-dir=${profil}`, '--window-size=500,1000', url], { stdio: 'ignore' });
  let uhr;
  try {
    const zeit = new Promise((_, nein) => { uhr = setTimeout(() => nein(new Error('kein Ergebnis vom Browser nach 150 s')), 150000); });
    const { pruefungen, fehler } = await Promise.race([ergebnis, zeit]);
    const schief = pruefungen.filter(p => !p.ok);
    assert.ok(pruefungen.length >= 34, `nur ${pruefungen.length} Prüfungen gemeldet`);
    assert.deepEqual(schief, [], schief.map(p => `${p.name}: ${p.info}`).join('\n') + (fehler.length ? '\n' + fehler.join('\n') : ''));
  } finally {
    clearTimeout(uhr);
    ff.kill('SIGTERM');
    server.closeAllConnections();
    server.close();
    await new Promise(r => setTimeout(r, 300));
    await rm(profil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
});
