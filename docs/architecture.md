# Architecture

Zenin is a Raycast extension backed by a local Swift command-line helper. The extension owns the interface and session lifecycle. The helper uses macOS frameworks for system operations.

```mermaid
flowchart TD
  UI[Raycast commands] --> Runner[Session runner]
  UI --> Store[Raycast LocalStorage]
  Runner --> Store
  Runner --> Bridge[Helper bridge]
  UI --> Bridge
  Bridge --> Helper[Swift helper]
  Helper --> Audio[Core Audio]
  Helper --> Workspace[AppKit and Shortcuts]
  Helper --> Devices[AVFoundation]
  Helper --> Calendar[EventKit]
```

## Components

- `src/domain` contains profile and session types, profile validation, and meeting link recognition.
- `src/services/store.ts` stores profiles, the active session, and up to 20 completed sessions in Raycast LocalStorage.
- `src/services/runner.ts` applies profile actions and compares live settings with recorded changes during restoration.
- `src/services/helper.ts` invokes the helper with an argument array and reads its versioned JSON response.
- `native/ZeninHelper` provides audio, application, calendar, camera inventory, and visible device-test operations.

## Session lifecycle

1. Zenin checks required actions and captures the current audio and app visibility state.
2. It saves the snapshot before making changes, then records each verified change as it completes.
3. End Meeting checks the current value against the value Zenin applied. Changed values and unavailable devices are presented for review.
4. A session interrupted during setup or restoration remains available for review on the next launch.

Apps launched during a meeting remain open. Focus Shortcuts are user-defined and the previous Focus state is not captured. App visibility restoration requires a user decision. See [implementation notes](../ZENIN.md) for the capability matrix and hardware validation plan.

## Data and permissions

Profiles and session history remain in local Raycast storage. Calendar browsing is opt-in and reads titles, times, and supported links for the next 48 hours. Events are not persisted. Microphone and camera tests request access when started and run in a visible window until it is closed. Test media is not saved or transmitted. Camera inventory alone does not start capture.

The helper embeds usage descriptions from `Helper-Info.plist`. Permission prompts and device behavior should be checked in an installed Raycast environment on each supported macOS version. Users can revoke access in macOS System Settings.
