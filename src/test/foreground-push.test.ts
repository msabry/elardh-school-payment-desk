import { afterEach, expect, it, vi } from "vitest";
import { showForegroundNotification } from "@/lib/firebase-push";

afterEach(() => vi.unstubAllGlobals());
it("shows a native foreground notification through the messaging worker with the review destination", async () => {
  const showNotification = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("Notification", { permission: "granted" });
  vi.stubGlobal("navigator", { serviceWorker: { getRegistrations: async () => [
    { active: { scriptURL: "https://school.example/firebase-messaging-sw.js?publicConfig=1" }, showNotification },
  ] } });
  await showForegroundNotification("New entry", "Open to review", "TXN-1");
  expect(showNotification).toHaveBeenCalledWith("New entry", expect.objectContaining({ body: "Open to review", tag: "TXN-1", data: { path: "/review" } }));
});
it("never displays a native alert if permission was denied", async () => {
  const getRegistrations = vi.fn();
  vi.stubGlobal("Notification", { permission: "denied" });
  vi.stubGlobal("navigator", { serviceWorker: { getRegistrations } });
  await showForegroundNotification("New entry", "Open to review", "TXN-1");
  expect(getRegistrations).not.toHaveBeenCalled();
});
it("does not use an unrelated worker for school notifications", async () => {
  const showNotification = vi.fn();
  vi.stubGlobal("Notification", { permission: "granted" });
  vi.stubGlobal("navigator", { serviceWorker: { getRegistrations: async () => [
    { active: { scriptURL: "https://school.example/another-worker.js" }, showNotification },
  ] } });
  await showForegroundNotification("New entry", "Open to review", "TXN-1");
  expect(showNotification).not.toHaveBeenCalled();
});