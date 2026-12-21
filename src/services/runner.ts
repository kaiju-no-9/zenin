import {
  AudioDevice,
  Profile,
  Session,
  Snapshot,
  validateProfile,
} from "../domain/model";
import {
  call,
  defaults,
  hideApp,
  launchApp,
  listApps,
  listAudio,
  openURL,
  runShortcut,
  setAudio,
  setVolume,
} from "./helper";
import { getSession, now, saveSession, uid } from "./store";

async function snapshot(): Promise<Snapshot> {
  const [audio, apps] = await Promise.all([defaults(), listApps()]);
  return {
    capturedAt: now(),
    audio: {
      defaultInputDeviceId: audio.inputId,
      defaultOutputDeviceId: audio.outputId,
      outputVolume: audio.outputVolume,
    },
    apps: {
      runningBundleIds: apps.map((a) => a.bundleId),
      hiddenBundleIds: apps.filter((a) => a.hidden).map((a) => a.bundleId),
    },
  };
}
export async function startProfile(profile: Profile): Promise<Session> {
  if (!validateProfile(profile))
    throw new Error(
      "This profile is invalid. Edit it before starting a meeting.",
    );
  if (await getSession())
    throw new Error(
      "A previous Zenin session needs review before a new one can start.",
    );
  const [availableDevices, runningApps] = await Promise.all([
    call<AudioDevice[]>("audio", "list"),
    listApps(),
  ]);
  const runningIds = new Set(runningApps.map((app) => app.bundleId));
  const requestedOutput = profile.actions.find(
    (a) => a.enabled && a.type === "setAudioOutput",
  );
  const volumeTarget =
    requestedOutput?.type === "setAudioOutput"
      ? requestedOutput.deviceId
      : (await defaults()).outputId;
  for (const action of profile.actions.filter(
    (item) => item.enabled && item.required,
  )) {
    if (
      (action.type === "setAudioInput" || action.type === "setAudioOutput") &&
      !availableDevices.some((device) => device.id === action.deviceId)
    )
      throw new Error(
        `Required audio device is unavailable for action ${action.id}. Choose a connected device or make the action optional.`,
      );
    if (
      action.type === "setOutputVolume" &&
      !availableDevices.some(
        (device) => device.id === volumeTarget && device.canSetOutputVolume,
      )
    )
      throw new Error(
        "The selected output device does not support writable volume, so the required volume action cannot run.",
      );
    if (action.type === "launchApp" && !runningIds.has(action.bundleId)) {
      try {
        await call("apps", "resolve", "--bundle-id", action.bundleId);
      } catch {
        throw new Error(
          `Required application ${action.bundleId} is not installed.`,
        );
      }
    }
  }
  const before = await snapshot(); // Persist the complete snapshot before the first system change.
  const startedAt = now();
  const session: Session = {
    schemaVersion: 1,
    id: uid(),
    profileId: profile.id,
    profileName: profile.name,
    status: "applying",
    startedAt,
    reminderAt: profile.reminderMinutes
      ? new Date(
          Date.parse(startedAt) + profile.reminderMinutes * 60_000,
        ).toISOString()
      : undefined,
    snapshot: before,
    applied: [],
    failures: [],
    restoreConflicts: [],
  };
  await saveSession(session);
  for (const action of profile.actions.filter((item) => item.enabled)) {
    try {
      let field = "",
        old: unknown,
        value: unknown,
        reversible = false,
        appliedDeviceId: string | undefined;
      switch (action.type) {
        case "setAudioInput":
          field = "audio.input";
          old = before.audio.defaultInputDeviceId;
          value = (await setAudio("input", action.deviceId)).deviceId;
          reversible = typeof old === "string";
          break;
        case "setAudioOutput":
          field = "audio.output";
          old = before.audio.defaultOutputDeviceId;
          value = (await setAudio("output", action.deviceId)).deviceId;
          reversible = typeof old === "string";
          break;
        case "setOutputVolume":
          field = "audio.volume";
          old = before.audio.outputVolume;
          value = (await setVolume(action.percent)).percent;
          appliedDeviceId = (await defaults()).outputId;
          reversible =
            typeof old === "number" && typeof appliedDeviceId === "string";
          break;
        case "launchApp":
          await launchApp(action.bundleId);
          break;
        case "openURL":
          await openURL(action.url);
          break;
        case "runShortcut":
          await runShortcut(action.shortcutName);
          session.applied.push({
            actionId: action.id,
            field: "focus.shortcut",
            before: null,
            after: action.shortcutName,
            appliedAt: now(),
            reversible: false,
          });
          break;
        case "hideApps": {
          const prior = before.apps;
          if (!prior)
            throw new Error(
              "App visibility could not be inspected; no apps were hidden.",
            );
          for (const bundleId of action.bundleIds) {
            if (
              !prior.runningBundleIds.includes(bundleId) ||
              prior.hiddenBundleIds.includes(bundleId)
            )
              continue;
            const result = await hideApp(bundleId, true);
            session.applied.push({
              actionId: action.id,
              field: `app.hidden:${bundleId}`,
              before: false,
              after: result.hidden,
              appliedAt: now(),
              reversible: true,
            });
            await saveSession(session);
          }
          break;
        }
      }
      if (field)
        session.applied.push({
          actionId: action.id,
          field,
          before: old,
          after: value,
          appliedAt: now(),
          reversible,
          deviceId: appliedDeviceId,
        });
      await saveSession(session); // Record each verified mutation immediately.
    } catch (error) {
      session.failures.push(
        `${action.id}: ${error instanceof Error ? error.message : "Action failed"}`,
      );
      await saveSession(session);
      if (action.required) {
        session.status = "needsAttention";
        await saveSession(session);
        return session;
      }
    }
  }
  session.status = session.failures.length ? "needsAttention" : "active";
  await saveSession(session);
  return session;
}

export async function restoreSession(
  session: Session,
  forceFields: string[] = [],
): Promise<Session> {
  session.status = "restoring";
  await saveSession(session);
  for (const change of [...session.applied].reverse()) {
    if (!change.reversible) continue;
    try {
      if (change.field.startsWith("app.hidden:")) {
        const bundleId = change.field.slice("app.hidden:".length);
        const apps = await listApps();
        const app = apps.find((item) => item.bundleId === bundleId);
        if (!app) {
          session.applied = session.applied.filter(
            (item) => item.field !== change.field,
          );
          await saveSession(session);
          continue;
        }
        if (!app.hidden) {
          session.applied = session.applied.filter(
            (item) => item.field !== change.field,
          );
          session.restoreConflicts = session.restoreConflicts.filter(
            (item) => item.field !== change.field,
          );
          await saveSession(session);
          continue;
        }
        if (!forceFields.includes(change.field)) {
          session.restoreConflicts = session.restoreConflicts.filter(
            (item) => item.field !== change.field,
          );
          session.restoreConflicts.push({
            field: change.field,
            originalValue: false,
            zeninAppliedValue: true,
            currentValue: true,
            reason: "unknown-current-state",
          });
          continue;
        }
        await hideApp(bundleId, false);
        session.applied = session.applied.filter(
          (item) => item.field !== change.field,
        );
        await saveSession(session);
        continue;
      }
      const current = await defaults();
      const currentValue =
        change.field === "audio.input"
          ? current.inputId
          : change.field === "audio.output"
            ? current.outputId
            : change.field === "audio.volume"
              ? { deviceId: current.outputId, percent: current.outputVolume }
              : undefined;
      const currentAudioValue =
        change.field === "audio.volume" ? current.outputVolume : currentValue;
      if (
        change.field === "audio.volume" &&
        current.outputId !== change.deviceId
      ) {
        session.restoreConflicts = session.restoreConflicts.filter(
          (item) => item.field !== change.field,
        );
        session.restoreConflicts.push({
          field: change.field,
          originalValue: change.before,
          zeninAppliedValue: change.after,
          currentValue,
          reason: "changed-after-apply",
        });
        continue;
      }
      const equal =
        change.field === "audio.volume"
          ? current.outputId === change.deviceId &&
            typeof change.after === "number" &&
            typeof currentAudioValue === "number" &&
            Math.abs(change.after - currentAudioValue) < 1
          : currentAudioValue === change.after;
      if (!equal && !forceFields.includes(change.field)) {
        session.restoreConflicts = session.restoreConflicts.filter(
          (c) => c.field !== change.field,
        );
        session.restoreConflicts.push({
          field: change.field,
          originalValue: change.before,
          zeninAppliedValue: change.after,
          currentValue,
          reason: "changed-after-apply",
        });
        continue;
      }
      if (
        (change.field === "audio.input" || change.field === "audio.output") &&
        typeof change.before === "string" &&
        !(await listAudio()).some((device) => device.id === change.before)
      ) {
        session.restoreConflicts = session.restoreConflicts.filter(
          (item) => item.field !== change.field,
        );
        session.restoreConflicts.push({
          field: change.field,
          originalValue: change.before,
          zeninAppliedValue: change.after,
          currentValue,
          reason: "device-unavailable",
        });
        continue;
      }
      if (change.field === "audio.input" && typeof change.before === "string")
        await setAudio("input", change.before);
      else if (
        change.field === "audio.output" &&
        typeof change.before === "string"
      )
        await setAudio("output", change.before);
      else if (
        change.field === "audio.volume" &&
        typeof change.before === "number"
      )
        await setVolume(change.before);
      session.applied = session.applied.filter(
        (item) => item.field !== change.field,
      );
    } catch (error) {
      session.failures.push(
        `Restore ${change.field}: ${error instanceof Error ? error.message : "Restore failed"}`,
      );
    }
    await saveSession(session);
  }
  session.status =
    session.restoreConflicts.length || session.failures.length
      ? "needsAttention"
      : "completed";
  session.endedAt = now();
  await saveSession(session);
  return session;
}

export async function inspectSystem() {
  const [audio, apps, cameras] = await Promise.all([
    defaults(),
    call<Array<{ bundleId: string; name: string; running: boolean }>>(
      "apps",
      "list",
    ),
    call<Array<{ id: string; name: string }>>("camera", "list"),
  ]);
  return { audio, apps, cameras };
}
