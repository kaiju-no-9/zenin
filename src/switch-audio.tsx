import {
  Action,
  ActionPanel,
  Icon,
  List,
  Toast,
  showToast,
} from "@raycast/api";
import { useEffect, useState } from "react";
import { AudioDevice } from "./domain/model";
import { listAudio, setAudio } from "./services/helper";
export default function Command() {
  const [devices, setDevices] = useState<AudioDevice[]>([]);
  const [error, setError] = useState("");
  async function refresh() {
    try {
      setDevices(await listAudio());
      setError("");
    } catch (e) {
      setError(String(e));
    }
  }
  useEffect(() => {
    void refresh();
  }, []);
  async function change(
    direction: "input" | "output",
    id: string,
    name: string,
  ) {
    try {
      await setAudio(direction, id);
      await showToast({
        style: Toast.Style.Success,
        title: `${direction === "input" ? "Microphone" : "Output"} changed`,
        message: name,
      });
      await refresh();
    } catch (e) {
      await showToast({
        style: Toast.Style.Failure,
        title: "Could not switch audio",
        message: String(e),
      });
    }
  }
  return (
    <List
      isLoading={!devices.length && !error}
      searchBarPlaceholder="Search connected audio devices"
    >
      <List.EmptyView
        title={error ? "Audio devices unavailable" : "No audio devices found"}
        description={
          error || "Connect or enable an audio device, then refresh."
        }
      />
      <List.Section title="Input devices">
        {devices
          .filter((d) => d.hasInput)
          .map((d) => (
            <List.Item
              key={`in-${d.id}`}
              title={d.name}
              subtitle={d.manufacturer}
              icon={Icon.Microphone}
              accessories={d.isDefaultInput ? [{ text: "Current input" }] : []}
              actions={
                <ActionPanel>
                  <Action
                    title="Use As Microphone"
                    icon={Icon.Microphone}
                    onAction={() => change("input", d.id, d.name)}
                  />
                  <Action
                    title="Refresh Devices"
                    icon={Icon.ArrowClockwise}
                    onAction={refresh}
                  />
                </ActionPanel>
              }
            />
          ))}
      </List.Section>
      <List.Section title="Output devices">
        {devices
          .filter((d) => d.hasOutput)
          .map((d) => (
            <List.Item
              key={`out-${d.id}`}
              title={d.name}
              subtitle={d.manufacturer}
              icon={Icon.Speaker}
              accessories={[
                ...(d.isDefaultOutput ? [{ text: "Current output" }] : []),
                ...(d.canSetOutputVolume && d.outputVolume !== undefined
                  ? [{ text: `${Math.round(d.outputVolume * 100)}%` }]
                  : [{ text: "Device volume unavailable" }]),
              ]}
              actions={
                <ActionPanel>
                  <Action
                    title="Use As Output"
                    icon={Icon.Speaker}
                    onAction={() => change("output", d.id, d.name)}
                  />
                </ActionPanel>
              }
            />
          ))}
      </List.Section>
    </List>
  );
}
