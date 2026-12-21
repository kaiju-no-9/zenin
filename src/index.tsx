import {
  Action,
  ActionPanel,
  Icon,
  List,
  Toast,
  open,
  showToast,
} from "@raycast/api";
import { useEffect, useRef, useState } from "react";
import { clearInterval, setInterval } from "node:timers";
import { AudioDevice, Profile, Session } from "./domain/model";
import { listAudio, listCameras, openPrivacy } from "./services/helper";
import { getProfiles, getSession } from "./services/store";
import { startProfile } from "./services/runner";

export default function Command() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [session, setSession] = useState<Session>();
  const [devices, setDevices] = useState<AudioDevice[]>([]);
  const [cameras, setCameras] = useState<Array<{ id: string; name: string }>>(
    [],
  );
  const [error, setError] = useState("");
  const [clock, setClock] = useState(Date.now());
  const remindedSession = useRef("");
  async function refresh() {
    const [p, s, d, c] = await Promise.allSettled([
      getProfiles(),
      getSession(),
      listAudio(),
      listCameras(),
    ]);
    const issues: string[] = [];
    if (p.status === "fulfilled") setProfiles(p.value);
    else issues.push("Profiles could not be loaded");
    if (s.status === "fulfilled") setSession(s.value);
    else issues.push("Saved session could not be loaded");
    if (d.status === "fulfilled") setDevices(d.value);
    else issues.push("Audio device status unavailable");
    if (c.status === "fulfilled") setCameras(c.value);
    else issues.push("Camera inventory unavailable");
    setError(issues.join(" · "));
  }
  useEffect(() => {
    void refresh();
  }, []);
  useEffect(() => {
    if (!session?.reminderAt || session.status === "completed") return;
    const timer = setInterval(() => setClock(Date.now()), 10_000);
    return () => clearInterval(timer);
  }, [session?.id, session?.reminderAt, session?.status]);
  const secondsLeft = session?.reminderAt
    ? Math.max(0, Math.ceil((Date.parse(session.reminderAt) - clock) / 1000))
    : undefined;
  useEffect(() => {
    if (
      secondsLeft === 0 &&
      session &&
      remindedSession.current !== session.id
    ) {
      remindedSession.current = session.id;
      void showToast({
        style: Toast.Style.Success,
        title: "Meeting reminder",
        message: `${session.profileName} is at its reminder time. End or continue the meeting as you choose.`,
      });
    }
  }, [secondsLeft, session]);
  const selected = profiles.find((p) => p.isDefault) ?? profiles[0];
  async function start(profile: Profile) {
    try {
      const result = await startProfile(profile);
      setSession(result);
      await showToast({
        style: result.failures.length
          ? Toast.Style.Failure
          : Toast.Style.Success,
        title: result.failures.length
          ? "Meeting setup needs attention"
          : "Ready for your meeting",
        message: result.failures[0],
      });
    } catch (e) {
      await showToast({
        style: Toast.Style.Failure,
        title: "Could not start meeting",
        message: e instanceof Error ? e.message : "Unknown error",
      });
    }
  }
  return (
    <List
      isLoading={!profiles.length && !error}
      searchBarPlaceholder="Search profiles and readiness…"
    >
      <List.Section
        title={
          session
            ? `Meeting ${session.status === "active" ? "active" : "needs attention"} · ${session.profileName}`
            : "Readiness"
        }
      >
        <List.Item
          title={
            session
              ? `Meeting active · ${session.profileName}${secondsLeft === undefined ? "" : ` · ${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")} left`}`
              : selected?.actions.length
                ? "Ready for your meeting"
                : "Welcome to Zenin · configure a profile"
          }
          subtitle={`Input: ${devices.find((d) => d.isDefaultInput)?.name ?? "Unavailable"}  ·  Output: ${devices.find((d) => d.isDefaultOutput)?.name ?? "Unavailable"}  ·  Cameras: ${cameras.length}${error ? `  ·  ${error}` : ""}`}
          icon={session ? Icon.Clock : Icon.CheckCircle}
          actions={
            <ActionPanel>
              {session ? (
                <Action
                  title="End Meeting"
                  icon={Icon.Stop}
                  onAction={() =>
                    open("raycast://extensions/zenin/zenin/end-meeting")
                  }
                />
              ) : selected ? (
                <Action
                  title={`Start ${selected.name}`}
                  icon={Icon.Play}
                  onAction={() => start(selected)}
                />
              ) : null}
              <Action
                title="Switch Audio"
                icon={Icon.Speaker}
                onAction={() =>
                  open("raycast://extensions/zenin/zenin/switch-audio")
                }
              />
              <Action
                title="Manage Profiles"
                icon={Icon.List}
                onAction={() =>
                  open("raycast://extensions/zenin/zenin/manage-profiles")
                }
              />
              <Action
                title="Open Camera Privacy Settings"
                icon={Icon.Camera}
                onAction={async () => {
                  try {
                    await openPrivacy("camera");
                  } catch (e) {
                    await showToast({
                      style: Toast.Style.Failure,
                      title: String(e),
                    });
                  }
                }}
              />
            </ActionPanel>
          }
        />
      </List.Section>
      <List.Section title="Profiles">
        {profiles.map((profile) => (
          <List.Item
            key={profile.id}
            title={profile.name}
            subtitle={profile.description}
            icon={
              profile.icon === "audio"
                ? Icon.Microphone
                : profile.icon === "focus"
                  ? Icon.Clock
                  : Icon.Video
            }
            accessories={[
              ...(profile.isDefault ? [{ text: "Default" }] : []),
              {
                text: `${profile.actions.filter((a) => a.enabled).length} actions`,
              },
            ]}
            actions={
              <ActionPanel>
                <Action
                  title={`Start ${profile.name}`}
                  icon={Icon.Play}
                  onAction={() => start(profile)}
                />
                <Action
                  title="Manage Profiles"
                  onAction={() =>
                    open("raycast://extensions/zenin/zenin/manage-profiles")
                  }
                />
              </ActionPanel>
            }
          />
        ))}
      </List.Section>
      <List.Section title="Current Devices">
        {devices.map((device) => (
          <List.Item
            key={device.id}
            title={device.name}
            subtitle={device.manufacturer}
            accessories={[
              ...(device.isDefaultInput ? [{ text: "Input" }] : []),
              ...(device.isDefaultOutput ? [{ text: "Output" }] : []),
              ...(device.canSetOutputVolume && device.outputVolume !== undefined
                ? [{ text: `${Math.round(device.outputVolume * 100)}%` }]
                : []),
            ]}
            icon={
              device.hasInput && device.hasOutput
                ? Icon.Microphone
                : device.hasInput
                  ? Icon.Microphone
                  : Icon.Speaker
            }
          />
        ))}
      </List.Section>
      <List.Section title="Camera Inventory · discovery only">
        {cameras.length ? (
          cameras.map((camera) => (
            <List.Item
              key={camera.id}
              title={camera.name}
              subtitle="Available to macOS · Zenin does not preview or record"
              icon={Icon.Camera}
            />
          ))
        ) : (
          <List.Item
            title="No camera devices reported"
            subtitle="Camera permission is requested only if a future preview feature is started."
            icon={Icon.Camera}
          />
        )}
      </List.Section>
    </List>
  );
}
