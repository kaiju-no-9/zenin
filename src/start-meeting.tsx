import {
  Action,
  ActionPanel,
  Icon,
  List,
  Toast,
  showToast,
} from "@raycast/api";
import { useEffect, useState } from "react";
import { Profile } from "./domain/model";
import { startProfile } from "./services/runner";
import { getProfiles } from "./services/store";
export default function Command() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  useEffect(() => {
    void getProfiles().then(setProfiles);
  }, []);
  return (
    <List searchBarPlaceholder="Choose a meeting profile">
      <List.Section title="Profiles">
        {profiles.map((p) => (
          <List.Item
            key={p.id}
            title={p.name}
            subtitle={p.description}
            icon={
              p.icon === "audio"
                ? Icon.Microphone
                : p.icon === "focus"
                  ? Icon.Clock
                  : Icon.Video
            }
            actions={
              <ActionPanel>
                <Action
                  title={`Start ${p.name}`}
                  icon={Icon.Play}
                  onAction={async () => {
                    try {
                      const s = await startProfile(p);
                      await showToast({
                        style: s.failures.length
                          ? Toast.Style.Failure
                          : Toast.Style.Success,
                        title: s.failures.length
                          ? "Setup needs attention"
                          : "Meeting setup applied",
                        message: s.failures[0],
                      });
                    } catch (e) {
                      await showToast({
                        style: Toast.Style.Failure,
                        title: "Could not start meeting",
                        message: String(e),
                      });
                    }
                  }}
                />
              </ActionPanel>
            }
          />
        ))}
      </List.Section>
    </List>
  );
}
