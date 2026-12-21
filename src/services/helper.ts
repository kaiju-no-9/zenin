import { getPreferenceValues } from "@raycast/api";
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { AudioDevice } from "../domain/model";

const run = promisify(execFile);
type Envelope<T> =
  | { protocolVersion: 1; ok: true; data: T }
  | {
      protocolVersion: 1;
      ok: false;
      error: { code: string; message: string; retryable?: boolean };
    };
export const helperPath = () =>
  getPreferenceValues<{ helperPath?: string }>().helperPath?.trim() ||
  `${process.cwd()}/native/ZeninHelper/.build/release/zenin-helper`;
export async function call<T>(...args: string[]): Promise<T> {
  let stdout: string;
  try {
    ({ stdout } = await run(helperPath(), ["--json", ...args], {
      timeout:
        args[0] === "calendar" && args[1] === "request" ? 300_000 : 15_000,
      maxBuffer: 2_000_000,
      encoding: "utf8",
    }));
  } catch (error) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? String((error as { code: unknown }).code)
        : "";
    if (code === "ENOENT")
      throw new Error(
        "Zenin's native helper is missing. Build it with npm run build:helper and set its path in extension preferences.",
      );
    if (code === "ETIMEDOUT")
      throw new Error(
        "The native helper timed out. Check the audio device and try again.",
      );
    throw new Error(
      "Zenin's native helper could not complete the request. Rebuild it and try again.",
    );
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(stdout);
  } catch {
    throw new Error("Zenin helper returned invalid JSON.");
  }
  if (!parsed || typeof parsed !== "object")
    throw new Error("Zenin helper returned an invalid response envelope.");
  const result = parsed as Partial<Envelope<T>> & { requestId?: unknown };
  if (result.protocolVersion !== 1)
    throw new Error("Zenin helper protocol version is incompatible.");
  if (typeof result.requestId !== "string" || typeof result.ok !== "boolean")
    throw new Error("Zenin helper returned an invalid response envelope.");
  if (!result.ok) {
    const error = (result as { error?: unknown }).error;
    if (
      !error ||
      typeof error !== "object" ||
      typeof (error as { code?: unknown }).code !== "string" ||
      typeof (error as { message?: unknown }).message !== "string"
    )
      throw new Error("Zenin helper returned an invalid error response.");
    throw new Error(
      `${(error as { code: string }).code}: ${(error as { message: string }).message}`,
    );
  }
  if (!Object.prototype.hasOwnProperty.call(parsed, "data"))
    throw new Error("Zenin helper returned no operation data.");
  return (parsed as Record<string, unknown>).data as T;
}
export const listAudio = () => call<AudioDevice[]>("audio", "list");
export const defaults = () =>
  call<{ inputId?: string; outputId?: string; outputVolume?: number }>(
    "audio",
    "get-defaults",
  );
export const setAudio = (direction: "input" | "output", id: string) =>
  call<{ deviceId: string }>(
    "audio",
    "set-default",
    "--direction",
    direction,
    "--device-id",
    id,
  );
export const setVolume = (percent: number) =>
  call<{ percent: number }>("audio", "set-volume", "--value", String(percent));
export const listApps = () =>
  call<
    Array<{ bundleId: string; name: string; running: boolean; hidden: boolean }>
  >("apps", "list");
export const launchApp = (bundleId: string) =>
  call<{ bundleId: string }>("apps", "launch", "--bundle-id", bundleId);
export const hideApp = (bundleId: string, hidden: boolean) =>
  call<{ bundleId: string; hidden: boolean }>(
    "apps",
    hidden ? "hide" : "unhide",
    "--bundle-id",
    bundleId,
  );
export const listCameras = () =>
  call<Array<{ id: string; name: string }>>("camera", "list");
export const openPrivacy = (pane: string) =>
  call<{ opened: boolean }>("system", "open-privacy-settings", "--pane", pane);
export const runShortcut = (name: string) =>
  call<{ name: string }>("shortcuts", "run", "--name", name);
export const openURL = (url: string) =>
  call<{ opened: boolean }>("url", "open", "--value", url);
export type CalendarStatus =
  | "authorized"
  | "notDetermined"
  | "denied"
  | "restricted"
  | "writeOnly"
  | "unknown";
export type CalendarMeeting = { title: string; start: string; url: string };
export const calendarStatus = () =>
  call<{ status: CalendarStatus }>("calendar", "status");
export const requestCalendar = () =>
  call<{ status: CalendarStatus }>("calendar", "request");
export const listMeetings = () => call<CalendarMeeting[]>("calendar", "list");
export function openDeviceTest(kind: "microphone" | "camera"): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(helperPath(), ["--interactive", kind], {
      detached: true,
      stdio: "ignore",
    });
    child.once("error", reject);
    child.once("spawn", () => {
      child.unref();
      resolve();
    });
  });
}
