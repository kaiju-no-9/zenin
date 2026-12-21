import { URL } from "node:url";

export type MeetingProvider = "Zoom" | "Google Meet" | "Microsoft Teams";

/** Recognize meeting links without rewriting their paths or invitation parameters. */
export function meetingProvider(raw: string): MeetingProvider | undefined {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port)
    return;
  const host = url.hostname.toLowerCase();
  if (
    (host === "zoom.us" || host.endsWith(".zoom.us")) &&
    /^\/j\/\d+\/?$/.test(url.pathname)
  )
    return "Zoom";
  if (
    host === "meet.google.com" &&
    /^\/[a-z]{3}-[a-z]{4}-[a-z]{3}\/?$/i.test(url.pathname)
  )
    return "Google Meet";
  if (
    (host === "teams.microsoft.com" || host === "teams.live.com") &&
    (/^\/l\/meetup-join\//i.test(url.pathname) ||
      /^\/meet\/[^/]+/i.test(url.pathname))
  )
    return "Microsoft Teams";
}
