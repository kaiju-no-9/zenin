Zenin — Meeting Mode for macOS
Build specification for coding agents
Product: Zenin
Type: Free, open-source Raycast extension for macOS
Repository slug: zenin
Proposed license: MIT
Status: Product and technical specification; implementation not yet started
Last updated: 15 December 2026

0. Instructions for the implementing agent
Treat this document as the source of truth for the first implementation. Do not turn Zenin into a generic productivity suite. Its central job is to prepare a Mac for a meeting, expose useful controls while the meeting is running, and safely restore the user's previous setup afterward.

Before writing code:
1. Inspect the installed Raycast API version and current Raycast extension documentation.
2. Verify every macOS API against current Apple documentation and the deployment target.
3. Build a capability matrix on real macOS hardware. Mark features as supported, best-effort, or not supported rather than pretending all Macs expose identical controls.
4. Keep the extension useful without a companion app, account, cloud service, API key, subscription, or telemetry.
5. Use public Apple APIs and user-authorized automation only. Do not depend on private frameworks, undocumented preferences, reverse-engineered IPC, or UI scripting as the default implementation.
6. Implement restoration and error handling before adding secondary features. A one-click setup tool that leaves the user's Mac in a broken state is worse than no tool.
What “reverse-engineering” means for this project
Use the reference product idea to reverse-engineer the user workflow and interaction model: one search command, one clear setup action, a compact control surface, useful presets, and quick restoration. Derive implementation details from public macOS and Raycast APIs. Do not copy proprietary source code, assets, branding, private protocols, or undocumented behavior from another product. Zenin must have its own implementation, interface, name, documentation, and license.
1. Product definition
1.1 One-line description
Zenin prepares your Mac for a meeting in one action—and gives you a safe way to undo the changes when the meeting ends.
1.2 Product promise
A user should be able to invoke Raycast, type Zenin, choose a meeting preset, and have Zenin perform the configured preparation steps:
- select an available microphone/input device;
- select an available speaker/headphone/output device;
- set a preferred output volume;
- enable a user-configured Focus mode through an optional Shortcut;
- launch the chosen meeting application;
- optionally open a meeting URL;
- optionally hide selected distracting applications;
- record the state Zenin changed so it can offer a safe restore operation.
During a meeting, the user can open Zenin to see the active preset, change audio devices, adjust output volume, inspect connected camera devices, open camera settings, and end the session.

When the meeting ends, Zenin restores the state it changed, but does not overwrite changes the user deliberately made during the meeting.
1.3 Target user
Anyone who regularly takes video or audio calls on a Mac: students, remote workers, teachers, creators, consultants, interview candidates, and people who use external displays, microphones, speakers, webcams, or headphones.

This is a consumer utility, not a developer-only tool. The UI must be understandable without terminal knowledge.
1.4 Product principles
1. One action, understandable result. Each command should have an obvious effect.
2. Local-first. Profiles and session data remain on the Mac.
3. Free and open source. No account, paid tier, telemetry, ads, or required hosted service.
4. Reversible by design. Snapshot before applying; restore only what Zenin actually changed.
5. Be honest about macOS limits. A feature unavailable through public APIs must be labelled best-effort or left to a user-configured Shortcut.
6. Explicit consent. Do not capture camera or microphone media in the background. Do not silently close apps or change privacy settings.
7. Graceful degradation. Missing hardware or permissions should disable only the affected action, not the whole profile.
8. No hidden daemon in MVP. The Raycast extension should work on demand. A persistent helper is a separate, opt-in future component.
2. Scope and release boundaries
2.1 MVP — must ship
Area	MVP behavior	Requirement
Profiles	Create, edit, duplicate, delete and select meeting presets	Required
Audio output	List available output devices and switch the default output	Required
Audio input	List available input devices and switch the default input	Required
Output volume	Read and set system output volume where the device exposes a writable volume property	Required, capability-checked
Meeting application	Launch a selected app by bundle identifier	Required
Meeting URL	Open a user-supplied URL, optionally as part of a profile	Required
Focus	Run user-configured Start/End Shortcuts	Optional integration, no private API
App distraction handling	Hide selected running applications and optionally restore visibility	Required, opt-in per profile
Session state	Snapshot, active-session indicator, end session, restore preview	Required
Device diagnostics	Show current default input/output and whether the chosen device is available	Required
Failure handling	Partial failure reporting and safe rollback/restore	Required
Local persistence	Store profiles and session data locally	Required
Preferences	Configure helper path/diagnostics and optional Shortcuts	Required
2.2 Version 1.x — add after MVP is reliable
- Meeting timer and end-of-meeting reminder.
- Countdown before starting a profile.
- A configurable “presentation setup” profile with optional app hiding.
- Quick microphone-level test initiated by the user, with a clear permission prompt and no recording.
- Camera preview initiated by the user, with explicit camera permission and no recording.
- Upcoming meeting detection through optional Calendar access.
- Quick actions for frequently used profiles.
- Menu-bar status command, if the Raycast menu-bar lifecycle meets the required UX.
- Import/export profiles as JSON.
- Optional per-app instructions for Zoom, Microsoft Teams, Google Meet, FaceTime, Webex and other conferencing apps.
2.3 Future / experimental
- App-specific mute/unmute integrations where a supported public API exists.
- Automatic meeting detection, enabled only by explicit opt-in.
- A small companion LaunchAgent for accurate timers or event observation.
- Native notification delivery for timer and device-disconnection alerts.
- Optional Shortcuts actions exposed by a tiny native companion app.
2.4 Explicit non-goals
Do not build these into the MVP:
- cloud accounts, remote control, sync servers, or analytics;
- meeting recording, transcription, screen recording, or audio storage;
- an AI meeting assistant;
- a replacement for Zoom, Teams, Meet, FaceTime or macOS System Settings;
- arbitrary shell-command execution from profile JSON;
- force-quitting applications;
- silently changing privacy permissions;
- using private APIs to switch Focus modes, camera defaults, or Bluetooth devices;
- promising that one setting will apply identically to every audio device or conference application.
3. User experience and information architecture
3.1 Main Raycast entry
The main command should be named Zenin. It opens a compact list/dashboard showing:
- current status: Ready, Meeting active, Needs attention, or Restore available;
- selected/default profile;
- current audio input and output;
- active meeting application, if known;
- a primary action: Start Meeting or End Meeting;
- secondary actions: Switch Audio, Open Camera Settings, Manage Profiles, Open Preferences.
The interface should use Raycast-native components: List, Detail, Form, ActionPanel, Action, Icon, Toast, and showHUD where appropriate. Avoid a webview or a custom visual framework.
3.2 Commands
Create a small number of useful commands. Do not create a separate command for every low-level setting.
Command	Raycast mode	Behavior
zenin	view	Main dashboard; show current state and profile actions
start-meeting	view or no-view	Start a selected/default profile; ask for missing input only when necessary
end-meeting	no-view or view	Restore state; show conflicts and choices where required
switch-audio	view	List available input/output devices and switch one
manage-profiles	view	Create/edit/duplicate/delete presets
zenin-status	menu-bar, optional	Show active profile and quick start/end actions
The main dashboard must still work if the menu-bar command is disabled. The extension must not require background refresh to start or end a session.
3.3 Primary workflow: start a meeting
1. User opens Raycast and searches Zenin.
2. Zenin shows available profiles and the current default devices.
3. User chooses a profile (for example, Video Call).
4. Zenin runs a preflight check:
   - Is the requested input device available?
   - Is the requested output device available?
   - Is the meeting app installed or launchable?
   - Is the meeting URL valid, if configured?
   - Are configured Shortcuts available?
   - Are there unsupported or permission-blocked actions?
5. Zenin captures the pre-session snapshot before changing any state.
6. Zenin applies actions in the profile's declared order.
7. Each successful action is recorded with its before value and applied value.
8. If an essential action fails, Zenin stops further essential actions and shows a clear partial-result screen. It offers rollback of the actions already applied.
9. If only an optional action fails, Zenin continues and marks the session Needs attention.
10. Zenin shows a success HUD/summary with the selected devices and launched app.
Do not silently substitute a different microphone or speaker. If a requested device is unavailable, ask the user to choose a fallback or skip that device action.
3.4 Primary workflow: end a meeting
1. User invokes End Meeting or chooses it from the dashboard.
2. Zenin loads the active session snapshot and latest applied values.
3. Zenin compares current state with the values it applied.
4. For a field that is unchanged since Zenin applied it, Zenin can safely restore the original value.
5. For a field that the user or another application changed during the meeting, Zenin marks a restore conflict and leaves the value untouched by default.
6. The user can select Restore safe changes, Review conflicts, or Keep current setup.
7. After restore, Zenin marks the session complete and retains a short local history entry (configurable retention).
3.5 Restore safety rule
Never blindly restore a stale snapshot. Example: Zenin changes output volume from 70% to 35%. During the call, the user changes it to 20%. On end, Zenin must not set it back to 70% without asking. The current value no longer equals the value Zenin applied, so that field is a conflict.

Use the same rule for audio devices and app visibility where state can be reliably read.
3.6 Example profiles
Ship three editable starter profiles. These are examples, not mandatory defaults.

Video Call
- preferred headset/speaker output;
- preferred microphone input;
- output volume around 35–50% (user editable; do not assume this is safe for everyone);
- run the optional Start Focus Shortcut;
- launch the user's selected meeting app;
- optionally open a meeting URL;
- optionally hide selected distracting apps.
Presentation
- preferred output device and volume;
- run a user-configured presentation/focus Shortcut;
- launch presentation app or browser URL;
- optionally hide apps chosen by the user;
- never automatically terminate apps.
Podcast / Recording
- preferred microphone and output device;
- optionally launch the user's recording application;
- show a warning if the preferred microphone is unavailable;
- do not start recording automatically.
4. Functional requirements
4.1 Profile management
Users must be able to:
- create a profile from scratch;
- duplicate a profile;
- edit its name, icon, description and actions;
- choose a default profile;
- reorder actions;
- enable/disable individual actions;
- mark actions as required or optional;
- select an application by installed app or bundle identifier;
- choose input/output devices from current hardware, while storing stable device identifiers and a readable label;
- export/import a profile as JSON in a later release.
A profile should be independent from a specific machine wherever possible. Device IDs can differ between Macs, so on import or when an ID disappears, use a matching strategy (persistent ID first; normalized name + transport as a suggestion only). Never silently select a possibly wrong device.
4.2 Audio device control
The native layer should expose:
- list all available Core Audio devices;
- identify input/output capability;
- read the current default input device;
- read the current default output device;
- set default input device;
- set default output device;
- read output volume when supported;
- set output volume when supported;
- read output mute state if exposed;
- set output mute state only when the selected device/system property supports it;
- subscribe to device/default-device change notifications while a command is active, if appropriate.
Every setter must:
1. validate that the device is still present;
2. query the property address and confirm it is settable;
3. call the public Core Audio setter;
4. check the returned OSStatus;
5. re-read the property because Core Audio may apply changes asynchronously;
6. return the actual result, not simply success: true because a setter was called.
Do not assume all devices support the same volume or mute properties. Report unsupported controls as unsupported, not as a generic failure.

Microphone mute caveat: there is no reliable universal system-level microphone mute control for every input device and conferencing app. Do not implement a fake global microphone mute toggle. In MVP, switch the input device and optionally adjust input gain where it is writable. Add mute/unmute only through a supported device or app-specific integration, with the target made clear in the UI.
4.3 Meeting app control
MVP app actions:
- launch a configured app by bundle identifier or application URL;
- check whether it is installed;
- check whether it is running;
- bring it to the foreground where macOS allows;
- open a supplied meeting URL using the system URL handler;
- optionally hide/unhide apps that Zenin hid earlier.
App launch must not depend on the app's display name. Store bundle identifiers and resolve the app URL at runtime.

Do not automatically close apps that were launched by Zenin. If an optional closeAppsStartedByZenin feature is added later, it must be disabled by default, must only target apps not running before the session, must use normal quit requests, and must ask for confirmation. Never force terminate in the default workflow.
4.4 Focus and Do Not Disturb integration
Use a user-configured Shortcuts integration as the supported bridge.

In profile preferences, allow the user to specify:
- Start shortcut name (optional), e.g. Zenin - Start Meeting Focus;
- End shortcut name (optional), e.g. Zenin - End Meeting Focus;
- whether the shortcut is required or best-effort.
Document how to create two Shortcuts in the Shortcuts app:
1. Zenin - Start Meeting Focus: use the Shortcuts Set Focus action to enable the user's chosen Focus.
2. Zenin - End Meeting Focus: use the Set Focus action to turn off the Focus the user chose for meetings.
Run the named shortcut through the macOS Shortcuts command-line interface only after checking that the command exists and the shortcut name is configured. Pass the shortcut name as a process argument; never interpolate it into a shell string.

Important limitations:
- Apple's public Focus APIs documented for third-party apps primarily support Focus Filters for the app's own behavior. They are not a general-purpose public API for an extension to arbitrarily switch the user's system Focus.
- Do not use private frameworks, undocumented defaults keys, or UI scripting to bypass this limitation.
- A user-created shortcut may not restore the exact Focus state that was active before the meeting. Explain this in the UI. If Zenin cannot confirm what Focus was active before, do not claim that it can restore it.
- If the shortcut is missing or fails, leave the rest of the profile usable and offer to open Shortcuts or Focus settings.
4.5 Camera handling
MVP:
- list camera devices available to macOS when the required access is available;
- show the camera name and connection/availability state where observable;
- offer an action to open the relevant meeting app's camera preferences or macOS privacy settings;
- store the user's preferred camera as a per-app preference/instruction, not a claimed global camera selection.
Important limitation: AVFoundation can discover capture devices and a camera app can select a device for its own capture session. This does not mean a third-party utility can universally change the default camera used by every other app. Do not promise global camera switching unless a documented public API is verified for the exact supported macOS version and app.

Camera preview is a later opt-in feature. If implemented, request camera permission only when the user explicitly starts preview, show a visible preview, do not record or save frames, and stop capture as soon as the preview closes.
4.6 Microphone check
MVP should not capture microphone audio in the background.

A later Test Microphone command may:
- clearly explain that it will access the microphone;
- request permission only after the user starts the test;
- display a simple live input-level meter;
- avoid saving, uploading or transmitting audio;
- stop capture immediately when the command closes or the user presses Stop.
Do not add transcription or recording to this utility.
4.7 App hiding and distraction handling
Allow profiles to list apps Zenin may hide during a meeting. The user must select these apps explicitly.

Rules:
- snapshot which selected apps were already running and hidden;
- hide only apps that were visible and running when Zenin started the session;
- record only the apps Zenin successfully hid;
- on restore, unhide an app only if Zenin hid it and it is still hidden;
- if the user explicitly hides an app again during the meeting, do not unhide it automatically;
- do not quit or force-quit apps;
- provide an Undo hide action during the meeting.
If the relevant native API is unavailable or fails in the chosen process context, present a manual fallback rather than simulating success.
4.8 Meeting links and calendar integration
MVP accepts an optional URL in the profile or start form. Validate that it is an allowed URL scheme (https, and optionally known conferencing deep-link schemes explicitly supported by the app adapter). Do not execute arbitrary URLs or shell commands from imported profiles.

Calendar integration is post-MVP and opt-in:
- request read-only EventKit access only when the user enables calendar support;
- show upcoming event title, start time and meeting URL;
- do not auto-join or auto-start recording;
- do not upload event data;
- handle denied permission gracefully.
4.9 Meeting timer and reminders
A simple user-visible timer can be added after core session reliability is established.
- User chooses 15, 25, 30, 45, 60 or custom minutes.
- Display remaining time in Zenin's dashboard.
- Offer a reminder at the end; do not automatically end a call or restore settings unless the user explicitly enables that behavior.
- Explain notification permission requirements.
Raycast background refresh is opportunistic and should not be treated as an exact real-time scheduler. If reliable scheduled restoration is needed, implement it in an optional native LaunchAgent with explicit installation/removal UX, or do not ship automatic restore timers. A user must always be able to end a session manually.
5. Technical architecture
5.1 Recommended architecture
Use a two-layer design:
┌──────────────────────────────────────────────────────────────┐
│                       Raycast Extension                       │
│                                                              │
│  Commands · Lists · Forms · Profiles · Session UI · Toasts   │
│  TypeScript + React + @raycast/api + @raycast/utils          │
└──────────────────────────────┬───────────────────────────────┘
                               │ typed JSON request/response
                               │ no shell command interpolation
┌──────────────────────────────▼───────────────────────────────┐
│                     Zenin Native Helper                       │
│                         Swift / macOS                         │
│                                                              │
│  Core Audio · AVFoundation discovery · NSWorkspace · AppKit   │
│  Permission/capability inspection · State snapshot/restore   │
└──────────────────────────────┬───────────────────────────────┘
                               │
                 ┌─────────────┼─────────────┐
                 ▼             ▼             ▼
             Core Audio    AppKit APIs    Shortcuts CLI
             hardware      app launch     user-authored
             routing       hide/unhide    automation
The extension owns the user experience and profile workflow. The native helper owns APIs that are more reliable in Swift than through shell scripts.
5.2 Why a native helper is recommended
- Core Audio is a C/Swift API and needs accurate property handling.
- AVFoundation is the supported way to discover capture devices.
- AppKit exposes application discovery, launching and visibility controls.
- A typed helper is easier to test than a large collection of fragile AppleScripts.
Prefer a source-available Swift helper bundled through a transparent, reproducible build. If Raycast Store review or packaging constraints make bundling a native executable impractical, ship a script-based MVP first and document which capabilities are unavailable until the helper is integrated. Do not make users install Xcode just to use a published extension.

Raycast's community extensions-swift-tools project is a useful reference for bridging Swift functionality into an extension. It currently documents Xcode 16.3+ as a development requirement; verify the current requirements before adopting it.
5.3 Suggested repository layout
zenin/
├── README.md
├── ZENIN.md
├── LICENSE
├── CONTRIBUTING.md
├── SECURITY.md
├── package.json
├── tsconfig.json
├── eslint.config.mjs
├── assets/
│   ├── extension-icon.png
│   └── profile-icons/
├── src/
│   ├── index.tsx
│   ├── start-meeting.tsx
│   ├── end-meeting.tsx
│   ├── switch-audio.tsx
│   ├── manage-profiles.tsx
│   ├── zenin-status.tsx
│   ├── components/
│   │   ├── Dashboard.tsx
│   │   ├── ProfileListItem.tsx
│   │   ├── DeviceListItem.tsx
│   │   ├── SessionSummary.tsx
│   │   ├── RestoreConflicts.tsx
│   │   └── ErrorDetail.tsx
│   ├── domain/
│   │   ├── profile.ts
│   │   ├── session.ts
│   │   ├── action.ts
│   │   ├── device.ts
│   │   └── errors.ts
│   ├── services/
│   │   ├── zenin-client.ts
│   │   ├── profile-store.ts
│   │   ├── session-store.ts
│   │   ├── profile-runner.ts
│   │   ├── restore-engine.ts
│   │   ├── preflight.ts
│   │   ├── shortcut-service.ts
│   │   └── app-service.ts
│   ├── hooks/
│   └── utils/
├── native/
│   └── ZeninHelper/
│       ├── Package.swift
│       ├── Sources/ZeninHelper/main.swift
│       ├── Sources/ZeninCore/AudioManager.swift
│       ├── Sources/ZeninCore/AppManager.swift
│       ├── Sources/ZeninCore/CameraDiscovery.swift
│       ├── Sources/ZeninCore/SystemSnapshot.swift
│       ├── Sources/ZeninCore/JSONProtocol.swift
│       └── Tests/ZeninCoreTests/
├── scripts/
│   ├── build-helper.sh
│   ├── verify-helper.sh
│   └── package-helper.sh
└── tests/
    ├── unit/
    ├── integration/
    └── fixtures/
Change the layout if the Raycast build system requires a different structure, but keep UI, domain logic, native operations and persistence separate.
5.4 Extension runtime
- TypeScript + React using the current supported Raycast API.
- Use @raycast/api for UI, preferences, navigation and storage APIs.
- Use @raycast/utils where it reduces boilerplate, such as runAppleScript for narrow, static compatibility tasks.
- Do not construct AppleScript by concatenating user input. Pass input as arguments.
- Use execFile/spawn with an executable path and an argument array for the native helper; do not use shell: true.
- Validate every helper response against a runtime schema (Zod or an equivalent small validator).
- Keep command timeouts bounded and show actionable errors.
5.5 Native helper runtime
- Swift executable using public frameworks: CoreAudio, AVFoundation, AppKit, Foundation, and optionally UserNotifications for a later release.
- No network access in MVP.
- No global background loop in MVP.
- Helper should finish short commands quickly and exit.
- Native helper must not retain microphone/camera access after a command ends.
- Avoid requesting camera/microphone entitlements unless a user-invoked capture feature actually needs them.
5.6 Native helper CLI protocol
Use a simple, versioned JSON protocol. The helper writes exactly one JSON envelope to stdout. Human-readable diagnostics go to stderr. Never mix logs into stdout.

Success envelope:
{
  "protocolVersion": 1,
  "ok": true,
  "requestId": "req_01",
  "data": {}
}
Error envelope:
{
  "protocolVersion": 1,
  "ok": false,
  "requestId": "req_01",
  "error": {
    "code": "DEVICE_NOT_FOUND",
    "message": "The selected output device is not currently available.",
    "retryable": true,
    "details": {}
  }
}
Recommended commands:
zenin-helper --json system status
zenin-helper --json audio list
zenin-helper --json audio get-defaults
zenin-helper --json audio set-default --direction output --device-id <id>
zenin-helper --json audio set-volume --direction output --value 40
zenin-helper --json apps list
zenin-helper --json apps launch --bundle-id <bundle-id>
zenin-helper --json apps hide --bundle-id <bundle-id>
zenin-helper --json apps unhide --bundle-id <bundle-id>
zenin-helper --json camera list
zenin-helper --json system open-privacy-settings --pane camera
For profile execution, prefer one JSON request through stdin over dozens of command-line flags:
{
  "operation": "apply-actions",
  "actions": [
    { "type": "set-default-audio-output", "deviceId": "device-id" },
    { "type": "set-default-audio-input", "deviceId": "device-id" },
    { "type": "set-output-volume", "value": 40 }
  ]
}
The helper must validate all action types and values. It must not accept arbitrary executable paths or shell strings from a profile.
6. Domain model and data contracts
Use TypeScript types as the contract between the UI, profile runner and persistence layer. Keep them mirrored in Swift Codable models or validate them at the boundary.
6.1 Profile
export type ZeninProfile = {
  schemaVersion: 1;
  id: string;
  name: string;
  description?: string;
  icon?: string;
  isDefault?: boolean;
  actions: ZeninAction[];
  createdAt: string;
  updatedAt: string;
};
6.2 Action union
export type ZeninAction =
  | { id: string; type: "setAudioOutput"; deviceId: string; required: boolean; enabled: boolean }
  | { id: string; type: "setAudioInput"; deviceId: string; required: boolean; enabled: boolean }
  | { id: string; type: "setOutputVolume"; percent: number; required: boolean; enabled: boolean }
  | { id: string; type: "setOutputMute"; muted: boolean; required: boolean; enabled: boolean }
  | { id: string; type: "runShortcut"; shortcutName: string; required: boolean; enabled: boolean }
  | { id: string; type: "launchApp"; bundleId: string; required: boolean; enabled: boolean }
  | { id: string; type: "openURL"; url: string; required: boolean; enabled: boolean }
  | { id: string; type: "hideApps"; bundleIds: string[]; required: boolean; enabled: boolean };
Do not expose runShell, runScript, executeCommand, or arbitrary AppleScript as profile action types.
6.3 Device model
export type AudioDevice = {
  id: string;                 // Core Audio device UID, not display name
  name: string;
  manufacturer?: string;
  transport?: string;
  hasInput: boolean;
  hasOutput: boolean;
  isDefaultInput: boolean;
  isDefaultOutput: boolean;
  isConnectedOrAvailable: boolean;
  outputVolume?: number;      // 0..1, only when readable
  canSetOutputVolume: boolean;
  outputMuted?: boolean;
  canSetOutputMute: boolean;
};
Optional values must remain optional. Do not fabricate a volume, mute state, battery level or connection state for a device that does not expose it.
6.4 Session model
export type ZeninSession = {
  schemaVersion: 1;
  id: string;
  profileId: string;
  profileName: string;
  status: "applying" | "active" | "needsAttention" | "restoring" | "completed" | "failed";
  startedAt: string;
  endedAt?: string;
  snapshot: SystemSnapshot;
  applied: AppliedChange[];
  failures: ActionFailure[];
  restoreConflicts: RestoreConflict[];
};

export type AppliedChange = {
  actionId: string;
  field: string;
  before: unknown;
  after: unknown;
  appliedAt: string;
  reversible: boolean;
};

export type RestoreConflict = {
  field: string;
  originalValue: unknown;
  zeninAppliedValue: unknown;
  currentValue: unknown;
  reason: "changed-after-apply" | "device-unavailable" | "unknown-current-state";
};
6.5 Snapshot model
Snapshot only what Zenin can read reliably and may actually change:
export type SystemSnapshot = {
  capturedAt: string;
  audio?: {
    defaultInputDeviceId?: string;
    defaultOutputDeviceId?: string;
    outputVolume?: number;
    outputMuted?: boolean;
  };
  apps?: {
    runningBundleIds: string[];
    hiddenBundleIds: string[];
  };
  focus?: {
    managedByShortcut: boolean;
    priorStateKnown: false;
  };
};
Do not store camera frames, microphone data, meeting contents, passwords, tokens, or calendar event details in the session snapshot.
6.6 Example profile JSON
{
  "schemaVersion": 1,
  "id": "video-call",
  "name": "Video Call",
  "description": "Prepare audio, Focus and meeting app for a call.",
  "icon": "video",
  "isDefault": true,
  "actions": [
    {
      "id": "output-headset",
      "type": "setAudioOutput",
      "deviceId": "REPLACE_WITH_DEVICE_UID",
      "required": false,
      "enabled": true
    },
    {
      "id": "input-microphone",
      "type": "setAudioInput",
      "deviceId": "REPLACE_WITH_DEVICE_UID",
      "required": false,
      "enabled": true
    },
    {
      "id": "volume",
      "type": "setOutputVolume",
      "percent": 40,
      "required": false,
      "enabled": true
    },
    {
      "id": "meeting-focus",
      "type": "runShortcut",
      "shortcutName": "Zenin - Start Meeting Focus",
      "required": false,
      "enabled": false
    },
    {
      "id": "launch-meet-app",
      "type": "launchApp",
      "bundleId": "REPLACE_WITH_MEETING_APP_BUNDLE_ID",
      "required": true,
      "enabled": true
    }
  ],
  "createdAt": "2026-12-15T00:00:00.000Z",
  "updatedAt": "2026-12-15T00:00:00.000Z"
}
The example uses placeholders intentionally. The app must resolve actual installed devices and bundle identifiers during setup; never ship fabricated device IDs.
7. Profile execution engine
7.1 Execution stages
Implement a deterministic runner with these stages:
LOAD PROFILE
    │
    ▼
VALIDATE PROFILE ── invalid ──► show validation error; do not apply anything
    │
    ▼
PREFLIGHT CHECKS ── required failure ──► show choices; do not apply anything
    │
    ▼
CAPTURE SNAPSHOT ── failure ──► abort before changes
    │
    ▼
CREATE SESSION(status=applying)
    │
    ▼
APPLY ACTIONS IN ORDER
    │       ├─ required action fails ─► stop; offer rollback
    │       └─ optional action fails ─► record; continue
    ▼
VERIFY APPLIED STATE
    │
    ▼
SESSION(status=active or needsAttention)
7.2 Preflight checks
- Validate action-specific inputs and ranges.
- Resolve selected device IDs.
- Confirm required devices remain available.
- Resolve application bundle identifiers.
- Validate URLs and allowed schemes.
- Confirm configured Shortcuts exist if the platform supports reliable listing; otherwise attempt execution and report a precise missing-shortcut error.
- Identify optional actions that will be skipped.
- Show a concise preflight confirmation if the profile includes disruptive steps such as hiding apps or changing Focus.
7.3 Action classification
Each action must declare:
- reversible: whether the previous state can be captured and restored;
- required: whether profile execution should stop if it fails;
- idempotent: whether running it more than once is safe;
- capability: the exact platform capability required.
Examples:
Action	Reversible?	Notes
Set default audio output	Yes	Snapshot prior device; verify current device before restore
Set default audio input	Yes	Same as output
Set output volume	Yes, if readable	Compare current value with Zenin's applied value before restoring
Run Focus Shortcut	Not guaranteed	Treat as externally managed; don't claim prior Focus was restored
Launch meeting app	Usually no	Do not close it automatically on end
Open meeting URL	No	Cannot meaningfully undo browser/app navigation
Hide selected app	Yes, conditionally	Only unhide if Zenin hid it and it remains hidden
7.4 Failure and rollback
If an essential action fails after earlier actions succeeded:
- stop applying later actions;
- show which actions succeeded and failed;
- offer Rollback changes made by Zenin;
- use the same conflict-aware restore algorithm;
- retain the failed session record for diagnosis;
- never report success when the helper returned a non-zero exit code or failed verification.
Do not automatically retry a hardware action repeatedly. One retry after re-enumerating the device may be reasonable; otherwise show the error.
8. Restoration engine
Restoration is a core feature, not a later enhancement.
8.1 Compare-before-restore algorithm
For each reversible field:
1. Read the current value.
2. Read the original snapshot value.
3. Read the value Zenin last applied.
4. If current equals Zenin-applied value, restore the original value.
5. If current differs, create a conflict and leave the current value untouched.
6. If current state cannot be read, do not guess; report unknown-current-state.
7. If the original device is no longer available, leave the current device selected and report device-unavailable.
Use tolerances for floating-point audio volume comparisons (for example, a small documented epsilon) and normalize values to a stable scale.
8.2 Conflict UI
The restore view should present each conflict clearly:
Output volume
Before Zenin:          70%
Zenin changed it to:    40%
Current value:          20%

The value changed while your meeting was active.
[Keep 20%] [Restore 70%]
Offer a global action for safe changes only and a separate force-restore action that requires explicit user choice.
8.3 Crash recovery
- Persist the session before the first mutation.
- Persist every successful action immediately after verification.
- On next Zenin launch, detect sessions left in applying, active, or restoring state.
- Do not auto-restore without asking. Show A previous Zenin session did not finish with Review and restore and Keep current setup actions.
- Make restore idempotent so it is safe to retry after a crash.
9. Persistence and local data
Store data locally in Raycast's supported extension support directory or storage API. If the native helper stores its own state, use ~/Library/Application Support/Zenin/ and document the exact files.

Suggested files:
Zenin/
├── profiles.json
├── preferences.json
├── active-session.json
└── history/
    └── <session-id>.json
Requirements:
- Use atomic writes: write temporary file, fsync if appropriate, then rename.
- Include schemaVersion and migration code.
- Keep only a bounded session history (for example, last 20 sessions; user configurable).
- Do not persist raw microphone/camera data or meeting contents.
- Do not store credentials.
- Avoid duplicate sources of truth between Raycast storage and Swift storage. Choose one owner for profiles and one owner for session state.
- If files are used, create the directory with user-only permissions where possible.
10. Permissions, privacy and security
10.1 Permission strategy
Ask for permissions only when a user invokes a feature that needs them.
Capability	Permission / limitation	Product behavior
Audio device routing	Core Audio device/property support	No microphone recording is required for device routing
Microphone level test	Microphone access and suitable app metadata/entitlements	Request only when test starts; never store audio
Camera preview	Camera access and suitable app metadata/entitlements	Request only when preview starts; never store frames
Calendar integration	EventKit calendar permission	Post-MVP, opt-in and read-only
App visibility	AppKit behavior may vary by execution context	Test; provide manual fallback
Focus mode	No general public third-party switch API	Use a user-owned Shortcut
Bluetooth audio connect	No universal public API for arbitrary macOS audio-device connection	Switch only among available Core Audio devices; direct user to Bluetooth settings to connect a disconnected device
10.2 Security rules
- No network access in MVP.
- No telemetry or analytics.
- No remote configuration.
- No dynamically downloaded executable from a Zenin-controlled server.
- No eval, shell concatenation or arbitrary command execution.
- Use an argument array for all child processes.
- Validate bundle IDs, URLs, device IDs, volume ranges and shortcut names.
- Restrict URL schemes to an allowlist; do not open file:, javascript:, or arbitrary command schemes from imported profiles.
- Do not log private meeting URLs or calendar event titles by default.
- Sanitize helper error details before displaying them.
- Imported profile JSON is untrusted input; validate schema and action allowlist before saving or executing.
- Make every state-changing action visible in the UI.
10.3 Privacy statement
Suggested public statement:
Zenin runs locally on your Mac. Meeting profiles and restore snapshots are stored locally. Zenin does not record meetings, capture microphone audio or camera video in the background, upload your data, or require an account. Optional macOS permissions are requested only for the feature that needs them.

Only publish this statement once the implementation matches it.
11. Error model
Use stable error codes so the UI and tests can reason about failures.
Code	Meaning	Suggested user message
HELPER_NOT_FOUND	Native helper missing	Zenin's system helper could not be found. Reinstall or rebuild the extension.
HELPER_VERSION_MISMATCH	Protocol version differs	Zenin needs a compatible helper version.
DEVICE_NOT_FOUND	Saved device unavailable	This audio device is not connected. Choose another device or skip this action.
PROPERTY_UNSUPPORTED	Device does not expose requested control	This device does not support that control.
PROPERTY_NOT_SETTABLE	Property exists but is read-only	macOS reports this setting as read-only for this device.
CORE_AUDIO_ERROR	Core Audio returned an error	macOS could not change the audio setting.
APP_NOT_INSTALLED	App bundle not found	The selected meeting app is not installed.
APP_LAUNCH_FAILED	App did not launch	macOS could not open the selected app.
SHORTCUT_NOT_FOUND	Configured Shortcut missing	Zenin could not find the configured Shortcut.
SHORTCUT_FAILED	Shortcut returned an error	The Focus Shortcut did not complete. Other Zenin actions may still have succeeded.
PERMISSION_DENIED	Permission denied	Enable the required permission in System Settings, then try again.
RESTORE_CONFLICT	User/system changed value	A setting changed during the meeting. Zenin left it untouched.
RESTORE_DEVICE_MISSING	Original device unavailable	The original device is not connected, so Zenin did not switch back.
INVALID_PROFILE	Profile schema/action invalid	This profile contains an invalid setting. Edit it before starting.
OPERATION_TIMEOUT	Operation timed out	macOS did not respond in time. Check the device and try again.
Never dump an entire Swift error, process environment or system log into the user-facing UI.
12. Testing strategy
12.1 Unit tests
Test at minimum:
- profile schema validation;
- profile migration;
- action ordering;
- required vs optional action behavior;
- URL scheme validation;
- bundle ID validation;
- device matching behavior;
- output volume normalization and comparison tolerance;
- compare-before-restore algorithm;
- conflict classification;
- crash recovery from every session status;
- idempotent restore;
- malformed helper JSON;
- helper timeout and non-zero exit status.
12.2 Native helper tests
- Parse Core Audio device lists.
- Handle zero devices.
- Handle device removal between list and set.
- Handle unsupported/read-only properties.
- Verify default input/output after setting.
- Handle Core Audio asynchronous change notifications.
- Enumerate camera devices without starting capture.
- Launch and resolve apps by bundle identifier.
- Hide/unhide only selected eligible apps.
12.3 Manual hardware test matrix
Test with:
- built-in speakers and microphone;
- wired USB headset;
- Bluetooth headphones already connected;
- HDMI/DisplayPort monitor audio;
- USB microphone;
- external webcam;
- no external hardware;
- device unplugged during a meeting;
- device reconnecting after a session starts;
- multiple available audio devices;
- unavailable preferred device;
- denied camera/microphone permissions;
- missing Shortcut;
- meeting app missing;
- meeting app already running;
- Mac sleep/wake during a session;
- Raycast quit/restart during an active session.
Test on both Apple Silicon and Intel Macs if the project claims both architectures.
12.4 Acceptance criteria
MVP is ready only when all of the following are true:
- A new user can create a profile without reading the source code.
- A profile can select an available audio input and output device.
- Zenin verifies that device changes took effect.
- Zenin can set output volume on supported devices and gracefully skip unsupported devices.
- A meeting app can be launched by bundle identifier.
- An optional URL opens through the system URL handler.
- A configured Focus Shortcut can be executed, with a clear error if missing.
- The pre-session state is saved before the first mutation.
- End Meeting restores unchanged settings.
- End Meeting does not overwrite a setting changed by the user during the session.
- An interrupted session is detected on the next launch and is not silently restored.
- No audio or video is recorded or transmitted.
- The extension works without an account, cloud service or API key.
- All tests pass and the helper's source/build process is documented.
13. Build and release plan
Phase 0 — technical spike
Goal: prove the riskiest platform operations before building the UI.
1. Scaffold a Raycast extension.
2. Build a tiny Swift command-line helper.
3. Enumerate Core Audio devices.
4. Read and set default output device.
5. Read and set default input device.
6. Read and set output volume where supported.
7. Launch an installed app by bundle identifier.
8. List camera devices without capturing video.
9. Run a user-named Shortcut with a safe argument boundary.
10. Produce machine-readable JSON for every operation.
Deliverable: a capability matrix and a working prototype. Do not proceed to broad UI until the device changes and verification work on actual hardware.
Phase 1 — MVP core
- Build profile schema and local persistence.
- Build main Zenin dashboard.
- Build profile creation/editing.
- Add audio input/output selectors.
- Add output-volume control.
- Add app launch and meeting URL actions.
- Add optional Start/End Shortcut integration.
- Add app hide/unhide behavior if it passes the native capability tests.
- Implement snapshots, active sessions and compare-before-restore.
- Add crash recovery and error display.
Deliverable: reliable Start Meeting and End Meeting workflows.
Phase 2 — usability and quality
- Add onboarding and starter profiles.
- Add device readiness diagnostics.
- Add quick audio switching command.
- Add camera inventory and app-settings shortcuts.
- Add profile import/export.
- Add accessible keyboard navigation and useful empty states.
- Add optional meeting timer/reminder.
- Add menu-bar status only if its lifecycle is reliable and its refresh cost is acceptable.
Deliverable: polished extension suitable for public beta.
Phase 3 — optional integrations
- Add read-only Calendar integration after permission UX is documented.
- Add user-initiated mic/camera tests.
- Add well-tested app-specific adapters.
- Consider an optional LaunchAgent only if there is a strong need for reliable automatic timers or event observation.
Deliverable: opt-in features that do not compromise the simple core.
Phase 4 — open-source release
- Publish MIT license.
- Add screenshots/GIFs of the Raycast workflows.
- Publish architecture and permissions documentation.
- Add GitHub Actions for lint, typecheck, unit tests, Swift tests and helper build.
- Publish reproducible helper build artifacts for supported architectures, with checksums and release notes.
- Add a security reporting policy.
- Submit to Raycast Store after validating current Store guidelines.
14. Suggested package manifest
Use the current Raycast extension template and current manifest schema. This is a starting point, not a guaranteed drop-in manifest; verify property names against the installed @raycast/api version.
{
  "name": "zenin",
  "title": "Zenin",
  "description": "Prepare your Mac for meetings with one action.",
  "icon": "assets/extension-icon.png",
  "author": "YOUR_GITHUB_USERNAME",
  "license": "MIT",
  "platforms": ["macOS"],
  "categories": ["Productivity", "System"],
  "keywords": ["meeting", "audio", "microphone", "camera", "focus", "workspace"],
  "commands": [
    {
      "name": "index",
      "title": "Zenin",
      "description": "View meeting status and manage presets.",
      "mode": "view"
    },
    {
      "name": "start-meeting",
      "title": "Start Meeting",
      "description": "Apply a meeting preset and launch your meeting app.",
      "mode": "view"
    },
    {
      "name": "end-meeting",
      "title": "End Meeting",
      "description": "Safely restore settings changed by Zenin.",
      "mode": "view"
    },
    {
      "name": "switch-audio",
      "title": "Switch Audio Device",
      "description": "Change the default audio input or output device.",
      "mode": "view"
    },
    {
      "name": "manage-profiles",
      "title": "Manage Meeting Profiles",
      "description": "Create and edit Zenin presets.",
      "mode": "view"
    }
  ],
  "dependencies": {
    "@raycast/api": "CURRENT_SUPPORTED_VERSION",
    "@raycast/utils": "CURRENT_SUPPORTED_VERSION"
  },
  "devDependencies": {
    "@raycast/eslint-config": "CURRENT_SUPPORTED_VERSION",
    "@types/node": "CURRENT_SUPPORTED_VERSION",
    "typescript": "CURRENT_SUPPORTED_VERSION"
  }
}
The real package.json must use published version numbers, scripts and lockfile. Do not leave placeholder versions in a release.
15. UI copy and interaction details
Prefer concise, reassuring language. Users should understand what Zenin changed and what it will restore.

Examples:
- Ready for your meeting
- Meeting setup applied
- Your microphone changed to MacBook Microphone
- Output device is unavailable
- Focus Shortcut skipped
- 3 settings are safe to restore
- 1 setting changed while you were in the meeting
- Zenin left your current volume unchanged
- Review previous session
Avoid:
- System optimized (vague)
- All settings restored when one or more fields were skipped
- Microphone muted unless the actual target microphone/app mute state was verified
- Camera switched unless the exact target application confirmed it
- Do Not Disturb enabled unless the Shortcut/API reported success
Dashboard state examples
Ready
Zenin
Ready for your meeting
Input:  MacBook Microphone
Output: AirPods Pro

[Start Video Call]
[Switch Audio] [Manage Profiles]
Active
Zenin
Meeting active · Video Call
Input:  USB Microphone
Output: AirPods Pro
Volume: 40%

[End Meeting]
[Switch Audio] [Open Camera Settings]
Restore conflict
Zenin
Your meeting has ended
2 settings can be restored safely
1 setting changed during the meeting

[Restore Safe Changes]
[Review Conflict]
[Keep Current Setup]
16. Open-source project requirements
License
Use MIT for the Zenin-authored extension and helper unless a dependency's license or legal review indicates otherwise. Include all required third-party notices. Do not copy source or assets from other projects without checking their license and attribution requirements.
Contribution standards
- TypeScript strict mode enabled.
- Swift concurrency and error handling reviewed; avoid force unwraps in system-facing code.
- Lint, format, typecheck and tests required in CI.
- Every new profile action must include validation, capability detection, snapshot/restore behavior or a clear reason it is non-reversible, and tests.
- Every system mutation must have a documented rollback path or explicit non-reversible label.
- Keep dependencies small and explain why each is needed.
- No telemetry packages.
- Provide a sample profile fixture without personal device IDs.
Suggested GitHub issues
1. [Spike] Enumerate Core Audio devices using Swift
2. [Spike] Set and verify default output device
3. [Spike] Set and verify default input device
4. [Spike] Inspect writable output-volume properties
5. [Spike] Launch macOS apps by bundle identifier
6. [Spike] Test app hide/unhide behavior from Raycast context
7. [Spike] Execute user-configured Shortcuts safely
8. [Feature] Define profile and action schemas
9. [Feature] Implement local profile store
10. [Feature] Implement preflight and profile runner
11. [Feature] Implement session snapshot persistence
12. [Feature] Implement conflict-aware restore engine
13. [Feature] Build main Zenin dashboard
14. [Feature] Build profile editor
15. [Feature] Add onboarding and starter profiles
16. [QA] Test device removal and restore conflict scenarios
17. [Release] Package universal helper and publish MIT release
17. Technical risks and decisions to validate
Risk	Why it matters	Required decision / mitigation
Core Audio property differences	Devices expose different readable/writable properties	Capability-check each device; test multiple hardware classes
Async audio changes	A set call may return before the HAL reflects the change	Re-read and verify; use listener notifications or bounded polling
Bluetooth connection control	Core Bluetooth is not a universal Bluetooth-audio routing API	Only switch among currently available Core Audio devices; open Bluetooth settings for disconnected devices
Global microphone mute	Hardware and apps expose different mute mechanisms	Do not promise universal mute; add explicit adapters only where supported
Global camera switch	AVFoundation discovery is not a universal system default-camera setter	Discover/list cameras; select per app where documented; otherwise guide the user
Focus control	Public Focus APIs are primarily app Focus Filters	Use user-created Shortcuts; no private APIs
App hiding	Behavior may differ in helper/process context	Prove it in the spike; preserve a manual fallback
Native helper packaging	Raycast Store/build rules may constrain bundled executables	Keep source and reproducible build; verify Store policy early
Exact timers	Raycast background refresh is not a real-time scheduler	Manual end action in MVP; optional LaunchAgent later
User changes during meeting	Blind restore can overwrite intentional changes	Compare current with applied value and surface conflicts
Raycast restart	Session could be left half-applied	Persist before changes and recover on next launch
18. Definition of done for the first coding agent
The first coding agent should not attempt all roadmap items. Complete the following vertical slice first:
1. Scaffold the Raycast extension and add the Zenin dashboard command.
2. Add a Swift helper that emits versioned JSON.
3. Enumerate Core Audio devices and display input/output devices in Raycast.
4. Switch the default output device and verify the new state.
5. Switch the default input device and verify the new state.
6. Set output volume only when supported and verify it.
7. Launch one selected meeting app.
8. Persist a snapshot before these mutations.
9. Implement End Meeting with compare-before-restore for those exact fields.
10. Add tests for device disappearance and user-changed volume/device conflicts.
Once this vertical slice works on a real Mac, add Focus Shortcuts, app hiding, camera inventory, profiles, and additional conveniences.

The most important deliverable is not the number of features. It is a trustworthy start/end cycle that makes a Mac meeting-ready and can safely undo its own changes.
19. Official technical references
Use these as the starting point; re-check current docs while implementing because APIs and Raycast packaging rules can change.
Raycast
- Raycast Extension API
- Manifest
- Preferences API
- Menu Bar Commands
- Background Refresh
- runAppleScript utility
- Raycast Swift Tools
- Raycast extension Store preparation guidance
Apple platform APIs
- Core Audio — AudioObjectSetPropertyData
- Core Audio — available devices
- AVCaptureDevice
- AVCaptureDevice.DiscoverySession
- Camera and microphone authorization
- App Intents — Focus
- NSWorkspace
- NSRunningApplication
- UserNotifications
- CoreBluetooth — CBCentralManager
Final implementation instruction
Build Zenin as a small, dependable macOS utility. Start with the audio-routing and restore engine, because these are the most concrete system controls in the product. Add Focus through user-authorized Shortcuts, not undocumented system manipulation. Treat camera selection, microphone mute, Bluetooth connection, and exact scheduling as capability-limited features until proven through public APIs on supported macOS versions. Keep every action local, transparent, testable, and reversible wherever technically possible.