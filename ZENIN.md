# Zenin implementation notes

## Capability matrix

| Capability | Implementation | Status |
| --- | --- | --- |
| Enumerate audio devices | Core Audio stream configuration and device UID | Implemented in source; hardware verification pending |
| Set default input/output | Core Audio setter followed by read-back | Implemented in source; hardware verification pending |
| Read/set output volume | Output scalar property; setter checks settable and verifies within 2% | Best-effort per device |
| Launch app | `NSWorkspace` lookup by bundle ID and launch | Public API; runtime verification pending |
| Open HTTP(S) link | `NSWorkspace.open` after scheme allowlist | Implemented |
| Start/end Focus | User-named Shortcuts CLI action | User-configured; exact prior Focus is not known |
| Hide/unhide apps | `NSRunningApplication.hide/unhide` for previously visible running apps | Best-effort; restore requires explicit conflict review because macOS does not identify who hid the app |
| Camera inventory | `AVCaptureDevice` video discovery, no capture session | Built-in devices from macOS 13; external-device discovery is added on macOS 14+; hardware verification pending |
| Meeting reminder | Optional profile duration and dashboard countdown/toast | Best-effort while the dashboard remains open; no automatic end or restore |
| Global camera selection | Not implemented | Not available through a universal public API |
| Background timer/reminder | Not implemented | Raycast refresh is not a precise scheduler |
| Menu-bar status | Not implemented | Deferred pending lifecycle validation |
| Calendar browsing | EventKit, explicit opt in | Reads supported meeting links in the next 48 hours without storing events |
| Device checks | Visible AVFoundation preview or audio level window | Starts on request and stops when the window closes |
| Meeting link adapters | Zoom, Google Meet and Teams HTTPS links | Opens the original link through macOS on request |
| LaunchAgent | Not implemented | The dashboard reminder does not require a background process |

This is a source-level matrix, not a claim that the hardware test plan has passed.

## Optional permissions

Calendar browsing asks for access only after the user enables it. EventKit requires full event access for reading on current macOS versions. Zenin reads titles, start times and supported meeting links. Disabling browsing stops further reads. Permission can be revoked in System Settings.

Microphone and camera access are requested only when the user starts a device check. The visible test window stops capture when closed. The helper does not save or transmit test media. Verify permission prompts, denial and window closure in the installed Raycast environment on each supported macOS version.

## Manual validation before public beta

Test built-in input/output, USB headset, USB microphone, HDMI/DisplayPort audio, connected Bluetooth audio, multiple devices, unsupported output volume, missing preferred device, unplug during session, app already running, shortcut missing/failing, camera permission denied, hide/unhide refusal, Raycast restart during active session, and a user-changed volume/device during the meeting. Test Apple Silicon and Intel if both are supported.

## Restore semantics

Audio restores only when the live value still equals the last value Zenin verified, with a 1 percentage-point comparison tolerance for volume. A disconnected original device remains unrestored. A value changed during the meeting is surfaced as a conflict. Focus Shortcut state is external and not snapshotted. Apps launched by Zenin are not closed. Apps hidden by Zenin are unhidden only if they are still running and still hidden.

## Local profile format

Schema version 1. Import validates the action allowlist, URL schemes, bundle IDs and numeric ranges before saving. Profile export copies JSON to the clipboard; import accepts pasted JSON. Device IDs are machine-specific; if a device is missing, choose another device explicitly.
