import { URL } from "node:url";

export type Action =
  | {
      id: string;
      type: "setAudioOutput" | "setAudioInput";
      deviceId: string;
      required: boolean;
      enabled: boolean;
    }
  | {
      id: string;
      type: "setOutputVolume";
      percent: number;
      required: boolean;
      enabled: boolean;
    }
  | {
      id: string;
      type: "runShortcut";
      shortcutName: string;
      required: boolean;
      enabled: boolean;
    }
  | {
      id: string;
      type: "launchApp";
      bundleId: string;
      required: boolean;
      enabled: boolean;
    }
  | {
      id: string;
      type: "openURL";
      url: string;
      required: boolean;
      enabled: boolean;
    }
  | {
      id: string;
      type: "hideApps";
      bundleIds: string[];
      required: boolean;
      enabled: boolean;
    };

export type Profile = {
  schemaVersion: 1;
  id: string;
  name: string;
  description?: string;
  icon?: string;
  isDefault?: boolean;
  reminderMinutes?: number;
  actions: Action[];
  createdAt: string;
  updatedAt: string;
};
export type AudioDevice = {
  id: string;
  name: string;
  manufacturer?: string;
  transport?: string;
  hasInput: boolean;
  hasOutput: boolean;
  isDefaultInput: boolean;
  isDefaultOutput: boolean;
  isConnectedOrAvailable: boolean;
  outputVolume?: number;
  canSetOutputVolume: boolean;
  outputMuted?: boolean;
  canSetOutputMute: boolean;
};
export type Change = {
  actionId: string;
  field: string;
  before: unknown;
  after: unknown;
  appliedAt: string;
  reversible: boolean;
  deviceId?: string;
};
export type Conflict = {
  field: string;
  originalValue: unknown;
  zeninAppliedValue: unknown;
  currentValue: unknown;
  reason:
    "changed-after-apply" | "device-unavailable" | "unknown-current-state";
};
export type Snapshot = {
  capturedAt: string;
  audio: {
    defaultInputDeviceId?: string;
    defaultOutputDeviceId?: string;
    outputVolume?: number;
  };
  apps?: { runningBundleIds: string[]; hiddenBundleIds: string[] };
};
export type Session = {
  schemaVersion: 1;
  id: string;
  profileId: string;
  profileName: string;
  status:
    | "applying"
    | "active"
    | "needsAttention"
    | "restoring"
    | "completed"
    | "failed";
  startedAt: string;
  reminderAt?: string;
  endedAt?: string;
  snapshot: Snapshot;
  applied: Change[];
  failures: string[];
  restoreConflicts: Conflict[];
};

export function validateProfile(value: unknown): value is Profile {
  if (!value || typeof value !== "object") return false;
  const p = value as Profile;
  if (
    p.schemaVersion !== 1 ||
    typeof p.id !== "string" ||
    !p.id ||
    typeof p.name !== "string" ||
    !p.name.trim() ||
    !Array.isArray(p.actions) ||
    typeof p.createdAt !== "string" ||
    Number.isNaN(Date.parse(p.createdAt)) ||
    typeof p.updatedAt !== "string" ||
    Number.isNaN(Date.parse(p.updatedAt)) ||
    (p.isDefault !== undefined && typeof p.isDefault !== "boolean") ||
    (p.reminderMinutes !== undefined &&
      (!Number.isInteger(p.reminderMinutes) ||
        p.reminderMinutes < 5 ||
        p.reminderMinutes > 480))
  )
    return false;
  const actionIds = new Set<string>();
  return p.actions.every((a) => {
    if (
      !a ||
      typeof a !== "object" ||
      typeof a.id !== "string" ||
      !a.id ||
      actionIds.has(a.id) ||
      typeof a.enabled !== "boolean" ||
      typeof a.required !== "boolean"
    )
      return false;
    actionIds.add(a.id);
    switch (a.type) {
      case "setAudioInput":
      case "setAudioOutput":
        return typeof a.deviceId === "string" && !!a.deviceId;
      case "setOutputVolume":
        return Number.isFinite(a.percent) && a.percent >= 0 && a.percent <= 100;
      case "runShortcut":
        return typeof a.shortcutName === "string" && !!a.shortcutName.trim();
      case "launchApp":
        return /^[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(a.bundleId);
      case "openURL":
        try {
          return ["https:", "http:"].includes(new URL(a.url).protocol);
        } catch {
          return false;
        }
      case "hideApps":
        return (
          Array.isArray(a.bundleIds) &&
          new Set(a.bundleIds).size === a.bundleIds.length &&
          a.bundleIds.every(
            (id) =>
              typeof id === "string" &&
              /^[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(id),
          )
        );
      default:
        return false;
    }
  });
}
