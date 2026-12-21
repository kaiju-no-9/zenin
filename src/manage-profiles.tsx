import {
  Action,
  ActionPanel,
  Clipboard,
  Form,
  Icon,
  List,
  Toast,
  confirmAlert,
  showToast,
  useNavigation,
} from "@raycast/api";
import { useEffect, useState } from "react";
import {
  Action as ProfileAction,
  AudioDevice,
  Profile,
  validateProfile,
} from "./domain/model";
import { listAudio, listApps } from "./services/helper";
import { getProfiles, saveProfiles, uid, now } from "./services/store";

function profileIcon(name?: string) {
  return name === "audio"
    ? Icon.Microphone
    : name === "focus"
      ? Icon.Clock
      : Icon.Video;
}

function ProfileForm({
  original,
  devices,
  apps,
  onSave,
}: {
  original?: Profile;
  devices: AudioDevice[];
  apps: Array<{ bundleId: string; name: string; hidden: boolean }>;
  onSave: (profile: Profile) => Promise<void>;
}) {
  const { pop } = useNavigation();
  const value = <T extends ProfileAction["type"]>(type: T) =>
    original?.actions.find((a) => a.type === type);
  const output = value("setAudioOutput");
  const input = value("setAudioInput");
  const volume = value("setOutputVolume");
  const app = value("launchApp");
  const url = value("openURL");
  const shortcut = value("runShortcut");
  const hide = value("hideApps");
  return (
    <Form
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title="Save Profile"
            onSubmit={async (v) => {
              const text = (key: string) =>
                typeof v[key] === "string" ? (v[key] as string) : "";
              const checked = (key: string) => v[key] === true;
              const tags = (key: string) =>
                Array.isArray(v[key])
                  ? (v[key] as string[]).filter(
                      (item) => typeof item === "string",
                    )
                  : [];
              const actions: ProfileAction[] = [];
              if (text("output"))
                actions.push({
                  id: uid(),
                  type: "setAudioOutput",
                  deviceId: text("output"),
                  required: checked("outputRequired"),
                  enabled: checked("enableOutput"),
                });
              if (text("input"))
                actions.push({
                  id: uid(),
                  type: "setAudioInput",
                  deviceId: text("input"),
                  required: checked("inputRequired"),
                  enabled: checked("enableInput"),
                });
              if (text("volume") !== "")
                actions.push({
                  id: uid(),
                  type: "setOutputVolume",
                  percent: Number(text("volume")),
                  required: checked("volumeRequired"),
                  enabled: checked("enableVolume"),
                });
              if (text("shortcut").trim())
                actions.push({
                  id: uid(),
                  type: "runShortcut",
                  shortcutName: text("shortcut").trim(),
                  required: checked("shortcutRequired"),
                  enabled: checked("enableShortcut"),
                });
              const chosenBundleId =
                text("runningApp") || text("bundleId").trim();
              if (chosenBundleId)
                actions.push({
                  id: uid(),
                  type: "launchApp",
                  bundleId: chosenBundleId,
                  required: checked("appRequired"),
                  enabled: checked("enableApp"),
                });
              if (text("url").trim())
                actions.push({
                  id: uid(),
                  type: "openURL",
                  url: text("url").trim(),
                  required: checked("urlRequired"),
                  enabled: checked("enableURL"),
                });
              if (tags("hideApps").length)
                actions.push({
                  id: uid(),
                  type: "hideApps",
                  bundleIds: tags("hideApps"),
                  required: checked("hideAppsRequired"),
                  enabled: checked("enableHideApps"),
                });
              const pending = [...actions];
              const ordered = original
                ? [
                    ...original.actions.flatMap((old) => {
                      const index = pending.findIndex(
                        (action) => action.type === old.type,
                      );
                      if (index < 0) return [];
                      const [next] = pending.splice(index, 1);
                      return [{ ...next, id: old.id }];
                    }),
                    ...pending,
                  ]
                : actions;
              const profile: Profile = {
                schemaVersion: 1,
                id: original?.id ?? uid(),
                name: text("name").trim(),
                description: text("description").trim(),
                icon: text("icon") || "video",
                isDefault: checked("isDefault"),
                reminderMinutes: text("reminderMinutes")
                  ? Number(text("reminderMinutes"))
                  : undefined,
                actions: ordered,
                createdAt: original?.createdAt ?? now(),
                updatedAt: now(),
              };
              if (!validateProfile(profile)) {
                await showToast({
                  style: Toast.Style.Failure,
                  title: "Check profile fields",
                  message:
                    "Use a valid bundle ID, volume from 0 to 100, HTTP(S) link, and whole reminder minutes from 5 to 480.",
                });
                return;
              }
              await onSave(profile);
              pop();
            }}
          />
        </ActionPanel>
      }
    >
      <Form.TextField
        id="name"
        title="Name"
        defaultValue={original?.name}
        placeholder="Video Call"
      />
      <Form.TextField
        id="description"
        title="Description"
        defaultValue={original?.description}
        placeholder="Prepare audio for a call"
      />
      <Form.Dropdown
        id="icon"
        title="Profile icon"
        defaultValue={original?.icon ?? "video"}
      >
        <Form.Dropdown.Item value="video" title="Video Call" />
        <Form.Dropdown.Item value="audio" title="Audio" />
        <Form.Dropdown.Item value="focus" title="Focus" />
      </Form.Dropdown>
      <Form.TextField
        id="reminderMinutes"
        title="Optional meeting reminder (minutes)"
        defaultValue={
          original?.reminderMinutes ? String(original.reminderMinutes) : ""
        }
        placeholder="15, 25, 30, 45, 60 or custom (5–480)"
      />
      <Form.Description
        title="Reminder behavior"
        text="Zenin shows a countdown and toast while its dashboard is open. It never ends the call or restores settings automatically."
      />
      <Form.Checkbox
        id="isDefault"
        title="Default profile"
        label="Use this profile as the default"
        defaultValue={original?.isDefault ?? false}
      />
      <Form.Separator />
      <Form.Description
        title="Audio"
        text="Choose devices currently available on this Mac. If a saved device disappears, Zenin reports the issue instead of substituting another device."
      />
      <Form.Checkbox
        id="enableOutput"
        title="Output device"
        label="Change default output"
        defaultValue={output?.enabled ?? false}
      />
      <Form.Dropdown
        id="output"
        title="Output device"
        defaultValue={output && "deviceId" in output ? output.deviceId : ""}
      >
        <Form.Dropdown.Item value="" title="Choose a device" />
        {devices
          .filter((d) => d.hasOutput)
          .map((d) => (
            <Form.Dropdown.Item key={d.id} value={d.id} title={d.name} />
          ))}
      </Form.Dropdown>
      <Form.Checkbox
        id="outputRequired"
        title="Output requirement"
        label="Stop setup if this action fails"
        defaultValue={output?.required ?? false}
      />
      <Form.Checkbox
        id="enableInput"
        title="Microphone"
        label="Change default microphone"
        defaultValue={input?.enabled ?? false}
      />
      <Form.Dropdown
        id="input"
        title="Microphone"
        defaultValue={input && "deviceId" in input ? input.deviceId : ""}
      >
        <Form.Dropdown.Item value="" title="Choose a device" />
        {devices
          .filter((d) => d.hasInput)
          .map((d) => (
            <Form.Dropdown.Item key={d.id} value={d.id} title={d.name} />
          ))}
      </Form.Dropdown>
      <Form.Checkbox
        id="inputRequired"
        title="Microphone requirement"
        label="Stop setup if this action fails"
        defaultValue={input?.required ?? false}
      />
      <Form.Checkbox
        id="enableVolume"
        title="Output volume"
        label="Set output volume"
        defaultValue={volume?.enabled ?? false}
      />
      <Form.TextField
        id="volume"
        title="Output volume (%)"
        defaultValue={
          volume && "percent" in volume ? String(volume.percent) : ""
        }
        placeholder="40"
      />
      <Form.Checkbox
        id="volumeRequired"
        title="Volume requirement"
        label="Stop setup if this action fails"
        defaultValue={volume?.required ?? false}
      />
      <Form.Separator />
      <Form.Description
        title="Meeting app and link"
        text="App actions use bundle identifiers. Links are limited to HTTP and HTTPS."
      />
      <Form.Checkbox
        id="enableApp"
        title="Meeting app"
        label="Launch the selected application"
        defaultValue={app?.enabled ?? false}
      />
      <Form.Dropdown
        id="runningApp"
        title="Choose a running app"
        defaultValue={
          app &&
          "bundleId" in app &&
          apps.some((item) => item.bundleId === app.bundleId)
            ? app.bundleId
            : ""
        }
      >
        <Form.Dropdown.Item value="" title="Choose an app" />
        {apps.map((item) => (
          <Form.Dropdown.Item
            key={item.bundleId}
            value={item.bundleId}
            title={item.name}
          />
        ))}
      </Form.Dropdown>
      <Form.TextField
        id="bundleId"
        title="App bundle ID"
        defaultValue={app && "bundleId" in app ? app.bundleId : ""}
        placeholder="us.zoom.xos"
      />
      <Form.Checkbox
        id="appRequired"
        title="App requirement"
        label="Stop setup if the app cannot launch"
        defaultValue={app?.required ?? true}
      />
      <Form.Checkbox
        id="enableURL"
        title="Meeting link"
        label="Open a meeting link"
        defaultValue={url?.enabled ?? false}
      />
      <Form.TextField
        id="url"
        title="Meeting URL"
        defaultValue={url && "url" in url ? url.url : ""}
        placeholder="https://…"
      />
      <Form.Checkbox
        id="urlRequired"
        title="Link requirement"
        label="Stop setup if the link cannot open"
        defaultValue={url?.required ?? false}
      />
      <Form.Checkbox
        id="enableShortcut"
        title="Start Focus Shortcut"
        label="Run the configured Shortcut"
        defaultValue={shortcut?.enabled ?? false}
      />
      <Form.TextField
        id="shortcut"
        title="Start Focus Shortcut"
        defaultValue={
          shortcut && "shortcutName" in shortcut ? shortcut.shortcutName : ""
        }
        placeholder="Zenin - Start Meeting Focus"
      />
      <Form.Checkbox
        id="shortcutRequired"
        title="Shortcut requirement"
        label="Stop setup if the Shortcut fails"
        defaultValue={shortcut?.required ?? false}
      />
      <Form.Description
        title="Focus restore"
        text="Shortcuts are user-owned. A shortcut may not restore the exact Focus state from before the meeting."
      />
      <Form.Checkbox
        id="enableHideApps"
        title="Distraction handling"
        label="Hide selected running apps"
        defaultValue={hide?.enabled ?? false}
      />
      <Form.TagPicker
        id="hideApps"
        title="Apps to hide"
        defaultValue={hide && "bundleIds" in hide ? hide.bundleIds : []}
      >
        {apps.map((item) => (
          <Form.TagPicker.Item
            key={item.bundleId}
            value={item.bundleId}
            title={`${item.name}${item.hidden ? " (already hidden)" : ""}`}
          />
        ))}
      </Form.TagPicker>
      <Form.Checkbox
        id="hideAppsRequired"
        title="App hiding requirement"
        label="Stop setup if an app cannot be hidden"
        defaultValue={hide?.required ?? false}
      />
      <Form.Description
        title="App visibility"
        text="Only selected apps that are already running and visible will be hidden. Zenin never quits apps."
      />
    </Form>
  );
}

export default function Command() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [devices, setDevices] = useState<AudioDevice[]>([]);
  const [apps, setApps] = useState<
    Array<{ bundleId: string; name: string; hidden: boolean }>
  >([]);
  const { push } = useNavigation();
  async function refresh() {
    const [p, d, a] = await Promise.all([
      getProfiles(),
      listAudio().catch(() => []),
      listApps().catch(() => []),
    ]);
    setProfiles(p);
    setDevices(d);
    setApps(a);
  }
  useEffect(() => {
    void refresh();
  }, []);
  async function save(profile: Profile) {
    const next = (await getProfiles()).filter((p) => p.id !== profile.id);
    if (profile.isDefault) for (const p of next) p.isDefault = false;
    if (!profile.isDefault && !next.some((p) => p.isDefault)) {
      if (next[0]) next[0].isDefault = true;
      else profile.isDefault = true;
    }
    await saveProfiles([...next, profile]);
    await refresh();
    await showToast({
      style: Toast.Style.Success,
      title: "Profile saved",
      message: profile.name,
    });
  }
  function edit(profile?: Profile) {
    push(
      <ProfileForm
        original={profile}
        devices={devices}
        apps={apps}
        onSave={save}
      />,
    );
  }
  return (
    <List searchBarPlaceholder="Manage meeting profiles">
      <List.Section title="Profiles">
        {profiles.map((p) => (
          <List.Item
            key={p.id}
            title={p.name}
            subtitle={p.description}
            icon={profileIcon(p.icon)}
            accessories={p.isDefault ? [{ text: "Default" }] : []}
            actions={
              <ActionPanel>
                <Action
                  title="Edit Profile"
                  icon={Icon.Pencil}
                  onAction={() => edit(p)}
                />
                <Action
                  title="Reorder Profile Actions"
                  icon={Icon.List}
                  onAction={() =>
                    push(<ActionOrder profile={p} onSaved={refresh} />)
                  }
                />
                <Action
                  title="Duplicate Profile"
                  icon={Icon.Duplicate}
                  onAction={async () => {
                    const copy: Profile = {
                      ...p,
                      id: uid(),
                      name: `${p.name} Copy`,
                      isDefault: false,
                      actions: p.actions.map((a) => ({ ...a, id: uid() })),
                      createdAt: now(),
                      updatedAt: now(),
                    };
                    await saveProfiles([...profiles, copy]);
                    await refresh();
                  }}
                />
                <Action
                  title="Set As Default"
                  icon={Icon.CheckCircle}
                  onAction={async () => {
                    const all = (await getProfiles()).map((item) => ({
                      ...item,
                      isDefault: item.id === p.id,
                    }));
                    await saveProfiles(all);
                    await refresh();
                  }}
                />
                <Action
                  title="Export Profile JSON"
                  icon={Icon.CopyClipboard}
                  onAction={async () => {
                    await Clipboard.copy(JSON.stringify(p, null, 2));
                    await showToast({
                      style: Toast.Style.Success,
                      title: "Profile JSON copied to clipboard",
                    });
                  }}
                />
                <Action
                  title="Delete Profile"
                  style={Action.Style.Destructive}
                  icon={Icon.Trash}
                  onAction={async () => {
                    if (profiles.length === 1) {
                      await showToast({
                        style: Toast.Style.Failure,
                        title: "Keep at least one profile",
                      });
                      return;
                    }
                    if (await confirmAlert({ title: `Delete ${p.name}?` })) {
                      const remaining = profiles.filter(
                        (item) => item.id !== p.id,
                      );
                      if (p.isDefault && remaining[0])
                        remaining[0].isDefault = true;
                      await saveProfiles(remaining);
                      await refresh();
                    }
                  }}
                />
              </ActionPanel>
            }
          />
        ))}
      </List.Section>
      <List.Section title="Profile tools">
        <List.Item
          title="Create Profile"
          icon={Icon.Plus}
          actions={
            <ActionPanel>
              <Action
                title="Create Profile"
                icon={Icon.Plus}
                onAction={() => edit()}
              />
            </ActionPanel>
          }
        />
        <List.Item
          title="Import Profile JSON"
          subtitle="Paste a Zenin profile JSON document"
          icon={Icon.Download}
          actions={
            <ActionPanel>
              <Action
                title="Import Profile JSON"
                icon={Icon.Download}
                onAction={() =>
                  push(
                    <Form
                      actions={
                        <ActionPanel>
                          <Action.SubmitForm
                            title="Validate And Import"
                            onSubmit={async (values) => {
                              try {
                                const json =
                                  typeof values.json === "string"
                                    ? values.json
                                    : "";
                                const parsed: unknown = JSON.parse(json);
                                if (!validateProfile(parsed))
                                  throw new Error(
                                    "Profile schema or action values are invalid.",
                                  );
                                const profile = {
                                  ...parsed,
                                  id: uid(),
                                  isDefault: false,
                                  createdAt: now(),
                                  updatedAt: now(),
                                } as Profile;
                                await saveProfiles([...profiles, profile]);
                                await refresh();
                                await showToast({
                                  style: Toast.Style.Success,
                                  title: "Profile imported",
                                  message: profile.name,
                                });
                              } catch (e) {
                                await showToast({
                                  style: Toast.Style.Failure,
                                  title: "Could not import profile",
                                  message: String(e),
                                });
                              }
                            }}
                          />
                        </ActionPanel>
                      }
                    >
                      <Form.TextArea
                        id="json"
                        title="Profile JSON"
                        placeholder="Paste a Zenin profile JSON document"
                      />
                    </Form>,
                  )
                }
              />
            </ActionPanel>
          }
        />
      </List.Section>
    </List>
  );
}

function ActionOrder({
  profile,
  onSaved,
}: {
  profile: Profile;
  onSaved: () => Promise<void>;
}) {
  const [actions, setActions] = useState(profile.actions);
  const { pop } = useNavigation();
  async function save() {
    const all = await getProfiles();
    await saveProfiles(
      all.map((item) =>
        item.id === profile.id ? { ...item, actions, updatedAt: now() } : item,
      ),
    );
    await onSaved();
    await showToast({
      style: Toast.Style.Success,
      title: "Action order saved",
    });
    pop();
  }
  function move(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= actions.length) return;
    const next = [...actions];
    [next[index], next[target]] = [next[target], next[index]];
    setActions(next);
  }
  return (
    <List searchBarPlaceholder="Reorder profile actions">
      <List.Section title={profile.name}>
        {actions.map((item, index) => (
          <List.Item
            key={item.id}
            title={item.type}
            subtitle={
              item.enabled
                ? item.required
                  ? "Enabled · required"
                  : "Enabled · optional"
                : "Disabled"
            }
            accessories={[{ text: `#${index + 1}` }]}
            actions={
              <ActionPanel>
                <Action
                  title="Move Earlier"
                  icon={Icon.ArrowUp}
                  onAction={() => move(index, -1)}
                />
                <Action
                  title="Move Later"
                  icon={Icon.ArrowDown}
                  onAction={() => move(index, 1)}
                />
                <Action
                  title="Save Action Order"
                  icon={Icon.CheckCircle}
                  onAction={save}
                />
              </ActionPanel>
            }
          />
        ))}
      </List.Section>
    </List>
  );
}
