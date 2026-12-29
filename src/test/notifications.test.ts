import { describe, expect, it } from "vitest";
import { notificationRecipients, stalePushToken } from "@/lib/notifications";
const rows = [["one@example.com", "One", "accountant1"], ["two@example.com", "Two", "accountant2"], [" TWO@example.com ", "Duplicate", " Accountant2 "], ["other@example.com", "Other", "accountant1"]];
describe("accountant notifications", () => {
  it("notifies only Accountant 2 when Accountant 1 records an entry", () => {
    expect(notificationRecipients(rows, " ONE@example.com ")).toEqual(["two@example.com"]);
  });
  it("does not notify for Accountant 2 or unlisted senders", () => {
    expect(notificationRecipients(rows, "two@example.com")).toEqual([]);
    expect(notificationRecipients(rows, "stranger@example.com")).toEqual([]);
    expect(notificationRecipients(rows, "")).toEqual([]);
  });
  it("removes only tokens explicitly rejected by FCM as stale", () => {
    const body = JSON.stringify({ error: { details: [{ "@type": "type.googleapis.com/google.firebase.fcm.v1.FcmError", errorCode: "UNREGISTERED" }] } });
    expect(stalePushToken(404, body)).toBe(true);
    expect(stalePushToken(400, JSON.stringify({ error: { status: "INVALID_ARGUMENT", message: "Invalid payload" } }))).toBe(false);
    expect(stalePushToken(429, body)).toBe(false);
  });
});