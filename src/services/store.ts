import { LocalStorage } from "@raycast/api";
import { Profile, Session, validateProfile } from "../domain/model";

const PROFILES = "profiles.v1";
const SESSION = "activeSession.v1";
const HISTORY = "sessionHistory.v1";
const uid = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
const now = () => new Date().toISOString();

export function starters(): Profile[] {
  const time = now();
  return [
    {
      schemaVersion: 1,
      id: "video-call",
      name: "Video Call",
      description: "Choose your call audio, then launch your meeting app.",
      icon: "video",
      isDefault: true,
      actions: [],
      createdAt: time,
      updatedAt: time,
    },
    {
      schemaVersion: 1,
      id: "presentation",
      name: "Presentation",
      description:
        "Set presentation audio and open your presentation app or link.",
      icon: "focus",
      actions: [],
      createdAt: time,
      updatedAt: time,
    },
    {
      schemaVersion: 1,
      id: "podcast",
      name: "Podcast / Recording",
      description:
        "Prepare audio and open your recording app. Zenin never starts recording.",
      icon: "audio",
      actions: [],
      createdAt: time,
      updatedAt: time,
    },
  ];
}

export async function getProfiles(): Promise<Profile[]> {
  const raw = await LocalStorage.getItem<string>(PROFILES);
  if (!raw) {
    const initial = starters();
    await saveProfiles(initial);
    return initial;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.every(validateProfile)) return parsed;
  } catch {
    /* show recoverable empty starter store */
  }
  const initial = starters();
  await saveProfiles(initial);
  return initial;
}
export async function saveProfiles(profiles: Profile[]) {
  await LocalStorage.setItem(PROFILES, JSON.stringify(profiles));
}
export async function getSession(): Promise<Session | undefined> {
  const raw = await LocalStorage.getItem<string>(SESSION);
  if (!raw) return;
  try {
    return JSON.parse(raw) as Session;
  } catch {
    return;
  }
}
export async function saveSession(session: Session) {
  await LocalStorage.setItem(SESSION, JSON.stringify(session));
}
export async function completeSession(session: Session) {
  session.status = "completed";
  session.endedAt = now();
  await LocalStorage.setItem(SESSION, "");
  const raw = await LocalStorage.getItem<string>(HISTORY);
  let history: Session[] = [];
  try {
    history = raw ? (JSON.parse(raw) as Session[]) : [];
  } catch {
    history = [];
  }
  await LocalStorage.setItem(
    HISTORY,
    JSON.stringify([session, ...history].slice(0, 20)),
  );
}
export { uid, now };
