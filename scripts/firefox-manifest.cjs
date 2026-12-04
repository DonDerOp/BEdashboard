// Firefox-variant van extension/manifest.json.
// Chrome en Edge laden de achtergrondcode als service worker en melden een fout bij background.scripts;
// Firefox kent in Manifest V3 geen service worker en heeft juist background.scripts nodig.
// world: "MAIN" in content_scripts werkt vanaf Firefox 128.
'use strict';

function firefoxManifest(manifest) {
  return {
    ...manifest,
    // epex-background.js laadt afrr-background.js in Chrome via importScripts; hier staan ze naast elkaar.
    background: { scripts: [manifest.background.service_worker, 'afrr-background.js'] },
    browser_specific_settings: {
      gecko: {
        id: 'balansenergie-all-in@donderop.github.io',
        strict_min_version: '128.0',
        data_collection_permissions: { required: ['none'] }
      }
    }
  };
}

module.exports = { firefoxManifest };
