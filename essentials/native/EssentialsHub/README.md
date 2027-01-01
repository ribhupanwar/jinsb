# Ribhu Essentials Hub V1
Standalone iOS SwiftUI source; public SDK APIs only.

- Font Manager: import TTF/OTF/TTC, preview supported faces, preview size, favorites. Process-only registration, not system-wide.
- Slim Volume: in-app vertical volume display and standard MPVolumeView. Does not replace iOS HUD.
- Media Saver: manually import user-authorized movie/image files from Files, local storage, share and delete. No Instagram hooks, URL downloading, or restriction bypass.
- Quick Notes: one manually saved protected local note.
- Text Editor Pro: visible Select All, Copy, Cut and native Paste controls for text in the app's own editor. No system-wide edit-menu modifications.
- Quick Calculator: four basic arithmetic operations.
- Image Compressor: local JPEG export and share. May lose transparency/metadata; not guaranteed to reduce every file.

Clipboard Pro and Color Call Log are separate sibling native projects. No background clipboard collection, system call log access, or third-party app injection.

Build on macOS with Xcode and XcodeGen: run xcodegen generate, open EssentialsHub.xcodeproj and select your own development team. iOS 17+ deployment. No extra entitlement is requested.

Validation: source inspection only. Xcode compilation, signing, on-device import, font registration, volume observation and UI behavior not verified in this environment. No IPA built. This is not a Jinsb package.
