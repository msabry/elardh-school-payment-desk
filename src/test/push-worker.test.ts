import { afterEach, expect, it, vi } from "vitest";
import { waitForMessagingWorker } from "@/lib/push-worker";

afterEach(() => vi.useRealTimers());
function installingWorker() {
  const worker = Object.assign(new EventTarget(), { state: "installing" });
  const registration = { installing: worker, waiting: null, active: null } as unknown as ServiceWorkerRegistration;
  return { worker, registration };
}
it("waits until the messaging worker is activated before subscribing", async () => {
  const { worker, registration } = installingWorker();
  const next = vi.fn();
  const pending = waitForMessagingWorker(registration).then(next);
  worker.state = "installed";
  worker.dispatchEvent(new Event("statechange"));
  await Promise.resolve();
  expect(next).not.toHaveBeenCalled();
  worker.state = "activated";
  worker.dispatchEvent(new Event("statechange"));
  await pending;
  expect(next).toHaveBeenCalledTimes(1);
});
it("continues immediately for an already activated worker", async () => {
  await expect(waitForMessagingWorker({ active: { state: "activated" } } as ServiceWorkerRegistration)).resolves.toBeUndefined();
});
it("reports a failed activation instead of creating a broken subscription", async () => {
  const { worker, registration } = installingWorker();
  const result = expect(waitForMessagingWorker(registration)).rejects.toThrow("could not activate");
  worker.state = "redundant";
  worker.dispatchEvent(new Event("statechange"));
  await result;
});
it("stops waiting if activation never completes", async () => {
  vi.useFakeTimers();
  const { registration } = installingWorker();
  const result = expect(waitForMessagingWorker(registration)).rejects.toThrow("timed out");
  await vi.advanceTimersByTimeAsync(15_000);
  await result;
});