# Clipboard Pro V1
Native SwiftUI project source, iOS 17+ deployment target. No Jinsb injection, no private APIs, and no background clipboard capture.

## Features
- Up to 2,000 saved text entries (16 KB UTF-8 per entry).
- Native Paste button for explicit user-authorized capture; manual add.
- Search all entries, pinned filter, copy, full detail, swipe delete.
- Duplicate refresh and oldest unpinned entry eviction; pinned items are retained unless explicitly deleted.
- Auto-expiry selectable (never / 7 / 30 / 90 days); never by default.
- Local JSON with iOS complete file protection, atomic writes and exclusion from device backups. No network or telemetry. Avoid saving passwords, OTPs or private keys; the app cannot reliably identify all secrets.

## Build
On a Mac with Xcode and XcodeGen installed, run `xcodegen generate` from this directory, then open ClipboardPro.xcodeproj. Select your own development team and a unique bundle identifier if necessary. Build and run on an iPhone. No custom entitlements needed.

Alternatively create an iOS SwiftUI app in Xcode, replace its generated app/view source with ClipboardPro/ClipboardProApp.swift, and use iOS 17+ as deployment target.

## Use
Copy text in another app, open Clipboard Pro, tap Paste, then search/pin/copy later. This does not expose a keyboard-wide history or automatically save every copy from other applications. Text only in V1. The stock iOS volume HUD and font settings are unchanged.

## Validation status
Source/package inspection only. This environment has no Swift or Xcode compiler, simulator, or device. iOS compilation, signing, and actual device behavior have not been verified. This ZIP is source, not an installable IPA.

## Device acceptance checklist
1. Save several clips and restart app; history persists.
2. Paste duplicates and verify one entry remains; pin and refresh it.
3. Pin an entry; clear unpinned and verify pinned remains.
4. Search, open, copy, delete, and clear all.
5. Confirm no background clipboard access occurs.
6. Test expired unpinned entries and history cap with synthetic text.
7. Lock/unlock and verify protected storage recovers without overwriting history.
