import assert from "node:assert/strict";
import test from "node:test";
import { validateProfile } from "../src/domain/model.ts";

const timestamp = "2026-01-01T00:00:00.000Z";
const profile = {
  schemaVersion: 1, id: "video", name: "Video Call", createdAt: timestamp, updatedAt: timestamp,
  reminderMinutes: 30,
  actions: [
    { id: "output", type: "setAudioOutput", deviceId: "speaker", enabled: true, required: true },
    { id: "volume", type: "setOutputVolume", percent: 40, enabled: true, required: false },
  ],
};

test("accepts a meeting profile with audio and a reminder", () => {
  assert.equal(validateProfile(profile), true);
});

test("rejects invalid reminder and volume values", () => {
  assert.equal(validateProfile({ ...profile, reminderMinutes: 2 }), false);
  assert.equal(validateProfile({ ...profile, actions: [{ ...profile.actions[1], percent: 101 }] }), false);
});
