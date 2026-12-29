import { readFileSync } from "node:fs";
import vm from "node:vm";
import { expect, it, vi } from "vitest";

function workerContext(windowClients: { url: string; navigate: ReturnType<typeof vi.fn>; focus: ReturnType<typeof vi.fn> }[]) {
  const handlers: Record<string, (event: unknown) => unknown> = {};
  const openWindow = vi.fn().mockResolvedValue(undefined);
  vm.runInNewContext(readFileSync("public/firebase-messaging-sw.js", "utf8"), {
    URL, importScripts: () => {}, firebase: { initializeApp: () => {}, messaging: () => {} },
    self: { location: new URL("https://school.example/firebase-messaging-sw.js"),
      addEventListener: (type: string, handler: (event: unknown) => unknown) => { handlers[type] = handler; },
      clients: { matchAll: async () => windowClients, openWindow },
    },
  });
  return { click: handlers["notificationclick"]!, openWindow };
}
it("opens the review page when an alert is tapped with the app closed", async () => {
  const { click, openWindow } = workerContext([]);
  const close = vi.fn();
  let work = Promise.resolve();
  click({ notification: { close }, stopImmediatePropagation: () => {}, waitUntil: (pending: Promise<void>) => { work = pending; } });
  await work;
  expect(close).toHaveBeenCalledTimes(1);
  expect(openWindow).toHaveBeenCalledWith("https://school.example/review");
});
it("navigates and focuses the existing school app instead of an unrelated window", async () => {
  const app = { url: "https://school.example/", navigate: vi.fn().mockResolvedValue(undefined), focus: vi.fn() };
  const unrelated = { url: "https://other.example/", navigate: vi.fn(), focus: vi.fn() };
  const { click, openWindow } = workerContext([unrelated, app]);
  let work = Promise.resolve();
  click({ notification: { close: () => {} }, stopImmediatePropagation: () => {}, waitUntil: (pending: Promise<void>) => { work = pending; } });
  await work;
  expect(app.navigate).toHaveBeenCalledWith("https://school.example/review");
  expect(app.focus).toHaveBeenCalledTimes(1);
  expect(unrelated.navigate).not.toHaveBeenCalled();
  expect(openWindow).not.toHaveBeenCalled();
});