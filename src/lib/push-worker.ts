// Push subscriptions require an activated worker, not merely a completed register() call.
export function waitForMessagingWorker(registration: ServiceWorkerRegistration): Promise<void> {
  if (registration.active?.state === "activated") return Promise.resolve();
  const worker = registration.installing ?? registration.waiting ?? registration.active;
  if (!worker) return Promise.reject(new Error("Notification worker is unavailable"));
  return new Promise((resolve, reject) => {
    const finish = (error?: Error) => {
      clearTimeout(timeout);
      worker.removeEventListener("statechange", check);
      if (error) reject(error); else resolve();
    };
    const check = () => {
      if (worker.state === "activated") finish();
      else if (worker.state === "redundant") finish(new Error("Notification worker could not activate"));
    };
    const timeout = setTimeout(() => finish(new Error("Notification worker activation timed out")), 15_000);
    worker.addEventListener("statechange", check);
    check();
  });
}