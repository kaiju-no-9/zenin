import {
  Action,
  ActionPanel,
  Alert,
  confirmAlert,
  getPreferenceValues,
  Icon,
  List,
  Toast,
  showToast,
} from "@raycast/api";
import { useEffect, useState } from "react";
import { Session } from "./domain/model";
import { restoreSession } from "./services/runner";
import { completeSession, getSession, saveSession } from "./services/store";
import { runShortcut } from "./services/helper";

function displayValue(field: string, value: unknown) {
  if (field === "audio.volume" && typeof value === "number")
    return `${Math.round(value)}%`;
  if (field === "audio.volume" && value && typeof value === "object") {
    const current = value as { percent?: unknown; deviceId?: unknown };
    return `${typeof current.percent === "number" ? `${Math.round(current.percent)}%` : "unknown volume"} on ${typeof current.deviceId === "string" ? current.deviceId : "unknown output"}`;
  }
  return value === undefined ? "unknown" : String(value);
}
export default function Command() {
  const [session, setSession] = useState<Session>();
  useEffect(() => {
    void getSession().then(setSession);
  }, []);
  async function restore(force: string[] = []) {
    if (!session) return;
    const result = await restoreSession(session, force);
    const focusChange = result.applied.find(
      (change) => change.field === "focus.shortcut",
    );
    const endShortcut = getPreferenceValues<{
      endFocusShortcut?: string;
    }>().endFocusShortcut?.trim();
    if (focusChange && endShortcut) {
      try {
        await runShortcut(endShortcut);
        result.applied = result.applied.filter(
          (change) => change.field !== "focus.shortcut",
        );
        await saveSession(result);
      } catch (error) {
        result.failures.push(`End Focus Shortcut: ${String(error)}`);
        await saveSession(result);
      }
    }
    setSession({ ...result });
    if (!result.restoreConflicts.length && !result.failures.length) {
      await completeSession(result);
      setSession(undefined);
      await showToast({
        style: Toast.Style.Success,
        title: "Meeting setup restored",
      });
    } else
      await showToast({
        style: Toast.Style.Failure,
        title: "Review restore results",
        message: `${result.restoreConflicts.length} conflict(s), ${result.failures.length} issue(s)`,
      });
  }
  if (!session)
    return (
      <List.EmptyView
        title="No active meeting session"
        description="Zenin has no saved setup to restore."
        icon={Icon.CheckCircle}
      />
    );
  return (
    <List searchBarPlaceholder="Review your restore">
      <List.Section title={`${session.profileName} · ${session.status}`}>
        <List.Item
          title={`${session.applied.length} changes recorded`}
          subtitle={`${session.restoreConflicts.length} restore conflicts · ${session.failures.length} issues`}
          icon={Icon.ExclamationMark}
          accessories={session.restoreConflicts.map((c) => ({
            text: `${c.field}: now ${displayValue(c.field, c.currentValue)} · before ${displayValue(c.field, c.originalValue)}`,
          }))}
          actions={
            <ActionPanel>
              <Action
                title="Restore Safe Changes"
                icon={Icon.Undo}
                onAction={() => restore()}
              />
              <Action
                title="Review And Restore Conflicts"
                style={Action.Style.Destructive}
                onAction={async () => {
                  if (
                    await confirmAlert({
                      title: "Restore conflicting values?",
                      message:
                        "This will overwrite settings changed after Zenin applied them.",
                      primaryAction: {
                        title: "Restore Conflicts",
                        style: Alert.ActionStyle.Destructive,
                      },
                    })
                  )
                    restore(session.restoreConflicts.map((c) => c.field));
                }}
              />
              <Action
                title="Keep Current Setup"
                onAction={async () => {
                  session.status = "completed";
                  await completeSession(session);
                  setSession(undefined);
                  await showToast({
                    style: Toast.Style.Success,
                    title: "Current setup kept",
                  });
                }}
              />
            </ActionPanel>
          }
        />
        {session.restoreConflicts.map((c) => (
          <List.Item
            key={c.field}
            title={c.field}
            subtitle={`Before ${displayValue(c.field, c.originalValue)} · Zenin applied ${displayValue(c.field, c.zeninAppliedValue)} · now ${displayValue(c.field, c.currentValue)}`}
            icon={Icon.Warning}
          />
        ))}
      </List.Section>
    </List>
  );
}
