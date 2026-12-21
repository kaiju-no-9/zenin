import {
  Action,
  ActionPanel,
  Icon,
  List,
  Toast,
  showToast,
} from "@raycast/api";
import { openDeviceTest, openPrivacy } from "./services/helper";

export default function Command() {
  async function start(kind: "microphone" | "camera") {
    try {
      await openDeviceTest(kind);
      await showToast({
        style: Toast.Style.Success,
        title: "Device test opened",
        message: "Close the test window to stop capture.",
      });
    } catch (e) {
      await showToast({
        style: Toast.Style.Failure,
        title: "Could not open device test",
        message: `Check the native helper path. ${String(e)}`,
      });
    }
  }
  return (
    <List>
      <List.Item
        title="Test Microphone"
        subtitle="Live level meter · no audio is saved"
        icon={Icon.Microphone}
        actions={
          <ActionPanel>
            <Action
              title="Start Microphone Test"
              onAction={() => start("microphone")}
            />
            <Action
              title="Open Microphone Privacy Settings"
              onAction={() => openPrivacy("microphone")}
            />
          </ActionPanel>
        }
      />
      <List.Item
        title="Preview Camera"
        subtitle="Live preview · no video is saved"
        icon={Icon.Camera}
        actions={
          <ActionPanel>
            <Action
              title="Start Camera Preview"
              onAction={() => start("camera")}
            />
            <Action
              title="Open Camera Privacy Settings"
              onAction={() => openPrivacy("camera")}
            />
          </ActionPanel>
        }
      />
      <List.EmptyView
        title="Device checks"
        description="Choose a test to request access. Close its visible window to stop capture."
      />
    </List>
  );
}
