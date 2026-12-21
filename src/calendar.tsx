import {
  Action,
  ActionPanel,
  Icon,
  List,
  LocalStorage,
  Toast,
  confirmAlert,
  showToast,
} from "@raycast/api";
import { useEffect, useState } from "react";
import { meetingProvider } from "./domain/meeting-links";
import {
  CalendarMeeting,
  CalendarStatus,
  calendarStatus,
  listMeetings,
  openPrivacy,
  openURL,
  requestCalendar,
} from "./services/helper";

const ENABLED = "calendarEnabled.v1";

export default function Command() {
  const [enabled, setEnabled] = useState(false);
  const [status, setStatus] = useState<CalendarStatus>("unknown");
  const [meetings, setMeetings] = useState<CalendarMeeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      const active = (await LocalStorage.getItem<string>(ENABLED)) === "true";
      setEnabled(active);
      if (!active) {
        setMeetings([]);
        return;
      }
      const result = await calendarStatus();
      setStatus(result.status);
      setMeetings(
        result.status === "authorized"
          ? (await listMeetings()).filter((item) => !!meetingProvider(item.url))
          : [],
      );
    } catch (e) {
      setError(String(e));
      setMeetings([]);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void refresh();
  }, []);

  async function enable() {
    if (
      !(await confirmAlert({
        title: "Enable Calendar browsing?",
        message:
          "macOS may ask for full calendar access. Zenin only reads upcoming meeting titles, times and links. Nothing is saved or joined automatically.",
        primaryAction: { title: "Request Access" },
      }))
    )
      return;
    setLoading(true);
    try {
      const result = await requestCalendar();
      setStatus(result.status);
      if (result.status === "authorized") {
        await LocalStorage.setItem(ENABLED, "true");
        await refresh();
      } else {
        await showToast({
          style: Toast.Style.Failure,
          title: "Calendar access unavailable",
          message: result.status,
        });
      }
    } catch (e) {
      await showToast({
        style: Toast.Style.Failure,
        title: "Calendar request failed",
        message: String(e),
      });
    } finally {
      setLoading(false);
    }
  }
  async function disable() {
    await LocalStorage.removeItem(ENABLED);
    setEnabled(false);
    setMeetings([]);
    setStatus("unknown");
  }
  async function openMeeting(url: string) {
    try {
      if (!(await openURL(url)).opened)
        throw new Error("macOS could not open the link.");
    } catch (e) {
      await showToast({
        style: Toast.Style.Failure,
        title: "Could not open meeting",
        message: String(e),
      });
    }
  }
  return (
    <List isLoading={loading} searchBarPlaceholder="Search upcoming meetings">
      {!enabled ? (
        <List.EmptyView
          title="Calendar browsing is off"
          description="Enable it to see meeting links from the next 48 hours. Access is requested only when you choose to enable it."
          actions={
            <ActionPanel>
              <Action
                title="Enable Calendar Browsing"
                icon={Icon.Calendar}
                onAction={enable}
              />
            </ActionPanel>
          }
        />
      ) : status !== "authorized" ? (
        <List.EmptyView
          title="Calendar access unavailable"
          description={`Permission status · ${status}`}
          actions={
            <ActionPanel>
              <Action
                title="Open Calendar Privacy Settings"
                onAction={() => openPrivacy("calendar")}
              />
              <Action title="Request Access" onAction={enable} />
              <Action title="Disable Calendar Browsing" onAction={disable} />
            </ActionPanel>
          }
        />
      ) : (
        <>
          {!meetings.length && (
            <List.EmptyView
              title="No supported meetings in the next 48 hours"
              description={
                error ||
                "Zoom, Google Meet and Teams links appear here when found in your calendar."
              }
              actions={
                <ActionPanel>
                  <Action title="Refresh" onAction={refresh} />
                  <Action
                    title="Disable Calendar Browsing"
                    onAction={disable}
                  />
                </ActionPanel>
              }
            />
          )}
          {meetings.map((meeting, index) => (
            <List.Item
              key={`${meeting.start}-${index}`}
              title={meeting.title}
              subtitle={`${meetingProvider(meeting.url)} · ${new Date(meeting.start).toLocaleString()}`}
              icon={Icon.Calendar}
              actions={
                <ActionPanel>
                  <Action
                    title="Open Meeting Link"
                    icon={Icon.Link}
                    onAction={() => openMeeting(meeting.url)}
                  />
                  <Action title="Refresh" onAction={refresh} />
                  <Action
                    title="Disable Calendar Browsing"
                    onAction={disable}
                  />
                </ActionPanel>
              }
            />
          ))}
        </>
      )}
      {error && !enabled && (
        <List.Item title="Calendar unavailable" subtitle={error} />
      )}
    </List>
  );
}
