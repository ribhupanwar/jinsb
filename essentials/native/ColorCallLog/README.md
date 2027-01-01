# Color Call Log V1
Standalone iOS SwiftUI source project; iOS 17+.
- Missed red, outgoing green, incoming blue.
- Direction icon plus explicit type labels; search/filter, manual add, delete, clear.
- Local protected storage, no networking and no collection of OS call history.
- Light and dark system appearance.

Build: on macOS with Xcode and XcodeGen, run `xcodegen generate` in this directory, open the generated project, choose your own signing team and unique bundle identifier as needed. Or use the Swift source in a new SwiftUI app.

This is not a Jinsb injection, does not read or modify Phone Recents, and is not an IPA. Records must be entered manually. No Swift compiler, Xcode or iOS device was available here. ZIP integrity checked, native build and device behavior unverified.

Device checks: add each direction, verify colors and labels, filter/search, restart and verify persistence, delete and clear. Confirm both light and dark appearance.
