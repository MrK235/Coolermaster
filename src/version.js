// App-Version: muss mit package.json und android/AndroidManifest.xml übereinstimmen (geprüft in tests/version.test.mjs)
(function (root) {
  const CM = root.CM = root.CM || {};
  CM.VERSION = '0.1.2';
})(typeof globalThis !== 'undefined' ? globalThis : this);
