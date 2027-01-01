# Ribhu Essentials

## Jinsb repository

The `repo.json` catalog now contains Source Check, Quick Calculator, Unit Converter and Bill Splitter. The three new utilities are preference-based JavaScript packages; outputs appear in the Jinsb Log. They have no private API calls, system UI hooks, clipboard access, or network access. Mock-host tests passed 12 assertions and the manifest build check passed; real Jinsb import/execution on an iPhone is not tested.

Develop with `node build.mjs`, `node build.mjs --check`, and `node test.mjs` from this directory.

## Native prototypes

- `native/ClipboardPro`: user-initiated text saving, up to 2,000 records, pin/search/copy.
- `native/ColorCallLog`: manually entered records with red missed, green outgoing, blue incoming.

Both are standalone SwiftUI source projects, not Jinsb packages or installable IPAs. See their individual READMEs for build instructions and limits. Neither native build has been device-tested.

- `native/EssentialsHub`: Font Manager (process-only preview), Slim Volume (in-app display), Media Saver (authorized local file import), Quick Notes, Quick Calculator and Image Compressor.

Essentials Hub is a separate standalone native prototype, not an installable Jinsb package. No native build or iPhone tests have been run. No system HUD replacement, Instagram hook, or third-party font/binary redistribution is included.
