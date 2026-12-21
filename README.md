<div align="center">
  <h1>Zenin</h1>
</div>

<p align="center">
  <samp>
    Local-first Raycast tools for setting up meetings and safely restoring your Mac afterward.
    <br />Profiles and session state stay on your device. No recording, uploads, or account required.
  </samp>
</p>

<p align="center">
  <samp>
    <a href="#features">features</a> &nbsp;•&nbsp;
    <a href="#getting-started">getting started</a> &nbsp;•&nbsp;
    <a href="ZENIN.md">development notes</a> &nbsp;•&nbsp;
    <a href="docs/architecture.md">architecture</a> &nbsp;•&nbsp;
    <a href="docs/releases.md">releases</a>
  </samp>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Raycast-FF6363?style=for-the-badge" alt="Raycast" />
  <img src="https://img.shields.io/badge/macOS-6E6E73?style=for-the-badge" alt="macOS" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Swift-F05138?style=for-the-badge" alt="Swift" />
  <img src="https://img.shields.io/badge/License-MIT-687078?style=for-the-badge" alt="MIT license" />
</p>

## ᴛʜᴇ ᴡᴏʀᴋꜰʟᴏᴡ

<table>
  <tr>
    <td valign="top" width="70%">

<p><samp><b>› PREPARE</b></samp></p>

Choose a profile to switch audio devices, adjust supported output volume, open a meeting app or link, and optionally run a Focus Shortcut.

<p><samp><b>› STAY IN CONTROL</b></samp></p>

Zenin records verified changes in a local session snapshot. It never ends a call or restores settings automatically when a reminder expires.

<p><samp><b>› RESTORE SAFELY</b></samp></p>

Before restoring, Zenin checks whether a value still matches what it changed. If something changed during the meeting, it shows a conflict for you to review.

    </td>
    <td align="center" valign="middle" width="30%">
      <img src="assets/extension-icon.png" width="180" alt="Zenin extension icon" />
    </td>
  </tr>
</table>

## Features

- Create, edit, duplicate, select, import, and export local meeting profiles.
- Inspect connected audio devices and current defaults; switch input/output and set output volume when a device exposes a writable property.
- Start an app by bundle identifier, open HTTP(S) meeting links, and optionally run a user-created Focus Shortcut.
- Snapshot state before applying actions, persist verified changes, and compare current values with Zenin's applied values before restoring.
- Review restore conflicts and explicitly choose before overwriting a changed value.
- Inspect camera device names without starting capture and open macOS privacy settings.
- Set an optional per-profile reminder. The dashboard shows a countdown and a toast at zero while open.
- Hide explicitly selected apps that were visible and running when a session started. Review before showing a hidden app again.

## Getting started

### Requirements

- macOS 13 or newer
- Raycast with its current extension runtime
- Node.js and npm
- Swift 5.9+ and Xcode Command Line Tools to build the optional native helper

### Run locally

1. Install dependencies with `npm install`.
2. Build the helper with `npm run build:helper`.
3. Run `npm run dev` from this directory to load the extension in Raycast.
4. If the helper is elsewhere, set its full path in Zenin's extension preferences.

The helper source is in [`native/ZeninHelper`](native/ZeninHelper). It uses Core Audio, AppKit, AVFoundation, and the macOS Shortcuts CLI. The helper communicates through a versioned JSON envelope and is invoked with an executable path and argument array; profile values are never evaluated as shell text.

## ꜰᴏᴄᴜꜱ ꜱʜᴏʀᴛᴄᴜᴛꜱ

Create a Start Shortcut in Apple's Shortcuts app (for example, `Zenin - Start Meeting Focus`) that sets your chosen Focus. Add it as an optional profile action, then set the matching end Shortcut in Zenin preferences. Shortcuts are user-authored and may not restore the exact Focus that was active before the meeting, so Zenin does not claim exact Focus restoration.

## Optional integrations

Open **Upcoming Meetings** to enable calendar browsing. macOS may request full calendar access because EventKit requires it to read events. Zenin reads upcoming events for the next 48 hours and displays supported Zoom, Google Meet and Teams links. It opens a link only when you select it. Event details are not saved or uploaded. Disable browsing in the command to stop reads, and use System Settings to revoke permission.

Open **Check Meeting Devices** and choose a microphone test or camera preview. macOS requests access on first use. A separate visible window shows the live level or preview. Close that window to stop capture. Zenin does not save or transmit test media. Device access depends on macOS identifying the built helper correctly.

Meeting link adapters recognize the supported providers' HTTPS join links and preserve their invitation parameters. Links open through macOS so the browser or installed meeting app can handle them. Zenin does not provide a universal mute control.

## Development checks

Run `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, and `npm run test:swift` on macOS. See the [release guide](docs/releases.md) for helper packaging and the remaining hardware checks.

## ʟɪᴍɪᴛꜱ & ʀᴇᴄᴏᴠᴇʀʏ

- Core Audio devices differ. Volume is shown and changed only when the selected device reports a readable/writable output-volume property.
- Camera inventory is discovery only. Zenin cannot switch the global camera used by other apps.
- App hide/unhide may be restricted by macOS or the host process. Restore asks before showing a hidden app because macOS does not report who hid it.
- Reminder toasts require the dashboard to remain open; Raycast is not a precise scheduler.
- Profiles, the active session, and the most recent 20 completed sessions are stored using Raycast `LocalStorage`. An interrupted session remains available for review; Zenin never silently restores after a restart.
- Hardware behavior has not been validated on representative Intel and Apple Silicon device matrices. Review [`ZENIN.md`](ZENIN.md) before relying on it for a meeting.

## ʟɪᴄᴇɴꜱᴇ

MIT. See [`LICENSE`](LICENSE).
