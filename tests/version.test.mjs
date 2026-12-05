// Versionsnummer: App, package.json und Android-Manifest müssen übereinstimmen
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const lies = f => readFileSync(new URL(f, root), 'utf8');

test('Version in src/version.js, package.json und AndroidManifest.xml gleich', () => {
  const app = lies('src/version.js').match(/CM\.VERSION = '([^']+)'/)[1];
  const pkg = JSON.parse(lies('package.json')).version;
  const apk = lies('android/AndroidManifest.xml').match(/android:versionName="([^"]+)"/)[1];
  assert.equal(app, pkg, 'package.json');
  assert.equal(app, apk, 'AndroidManifest.xml');
});
