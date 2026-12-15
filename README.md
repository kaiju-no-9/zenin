# Zenin

Zenin is a local-first Raycast extension for preparing a Mac for a meeting and restoring the audio setup afterward. Profiles and session state stay in Raycast's local extension storage. Zenin does not record audio/video, upload data, or require an account.

## Requirements

- macOS 13 or newer
- Raycast with its current extension runtime
- Node.js and npm to build the extension
- Swift 5.9+ and Xcode Command Line Tools to build the optional native helper from source

## Develop

1. Run `npm install`.
2. Build the helper with `npm run build:helper`.
3. In Raycast, run `npm run dev` from this directory to load the extension.
4. If you place the helper elsewhere, set its full path in Zenin's extension preferences.

The helper source is in `native/ZeninHelper`. It uses Core Audio, AppKit, AVFoundation and the macOS Shortcuts CLI. The helper communicates through a versioned JSON envelope and is always invoked with an executable path plus an argument array; profile values are never evaluated as shell text.

## Features

- Create, edit, duplicate, select, import and export local meeting profiles.
- Inspect connected audio devices and current defaults; switch input/output and set output volume when a device exposes a writable property.
- Start an app by bundle identifier, open HTTP(S) meeting links and optionally run a user-created Focus Shortcut.
- Snapshot state before applying actions, persist verified changes, and compare current values with Zenin's applied values before restoring.
- Show safe restore conflicts and require an explicit choice before overwriting a changed value.
- Inspect camera device names without starting capture; open macOS privacy settings.
- Set an optional per-profile meeting reminder. The dashboard shows a countdown and a toast when it reaches zero while the dashboard is open; it never ends the call or restores settings automatically.
- Hide only explicitly selected apps that were visible and running when a session started. Because macOS does not expose who hid an app, Zenin leaves it hidden on restore until you explicitly review that conflict.

## Focus Shortcuts

Create a Start Shortcut in Apple's Shortcuts app (for example, `Zenin - Start Meeting Focus`) that sets your chosen Focus. Add it as an optional profile action. Set the matching end Shortcut in Zenin preferences. Shortcuts are user-authored and may not restore the exact Focus that was active before the meeting, so Zenin does not claim Focus restoration is exact.

## Capability limits

- Core Audio devices differ. Volume is shown and changed only when the selected device reports a readable/writable output-volume property.
- Camera inventory is discovery only. Zenin cannot switch the global camera used by other apps.
- Focus is changed only through a user-configured Shortcut.
- App hide/unhide uses `NSRunningApplication` and may be restricted by macOS or the host process. Restore asks before showing a hidden app because Zenin cannot distinguish its own hide from a later user hide.
- Raycast is not a precise scheduler. Reminder toasts require the dashboard to remain open; the optional menu-bar status command is deferred until its lifecycle can be validated in Raycast.
- Hardware behavior has not been validated on representative Intel and Apple Silicon device matrices in this development environment. See `ZENIN.md` before relying on it for a meeting.

## Data and recovery

Profiles, the active session, and the most recent 20 completed sessions are stored using Raycast `LocalStorage`. An interrupted `applying`, `active`, or `restoring` session remains available for review; Zenin never silently restores after a restart. If the helper cannot read current state, restore is not guessed.

## Project status

Phase 1 and the non-conditional Phase 2 capabilities are implemented in source. The optional meeting reminder is dashboard-scoped; the menu-bar feature is deferred pending lifecycle validation. Public beta readiness still depends on installing dependencies, building the extension, testing it inside Raycast, and running the hardware matrix described in `ZENIN.md`.

## License

MIT. See `LICENSE`.
