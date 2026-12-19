import assert from "node:assert/strict";
import test from "node:test";
import { meetingProvider } from "../src/domain/meeting-links.ts";

test("recognizes supported meeting links and preserves invitation parameters", () => {
  const cases = [
    ["https://us02web.zoom.us/j/123456789?pwd=abc", "Zoom"],
    ["https://zoom.us/j/123456789", "Zoom"],
    ["https://meet.google.com/abc-defg-hij", "Google Meet"],
    ["https://teams.microsoft.com/l/meetup-join/19%3Ameeting/0?context=abc", "Microsoft Teams"],
    ["https://teams.live.com/meet/123456", "Microsoft Teams"],
  ] as const;
  for (const [url, expected] of cases) assert.equal(meetingProvider(url), expected, url);
});

test("ignores unrelated pages, malformed links and misleading hosts", () => {
  for (const url of ["not a URL", "http://meet.google.com/abc-defg-hij", "https://meet.google.com/", "https://zoom.us.example.com/j/123", "https://zoom.us@evil.example/j/123", "https://zoom.us:8443/j/123", "https://teams.microsoft.com/", "https://example.com/meet/123"]) {
    assert.equal(meetingProvider(url), undefined, url);
  }
});
