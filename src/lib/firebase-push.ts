import { waitForMessagingWorker } from "./push-worker";

export type PushStatus = "registered" | "not-configured" | "unsupported" | "open-in-new-tab" | "denied";

function config() {
  const appId = (import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_APP_ID"] as string | undefined) ?? "";
  return {
    apiKey: (import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_WEB_API_KEY"] as string | undefined) ?? "",
    projectId: (import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_PROJECT_ID"] as string | undefined) ?? "",
    appId,
    messagingSenderId: appId.split(":")[1] ?? "",
  };
}

export async function preparePush(requestPermission = true): Promise<{ status: PushStatus; token?: string }> {
  if (window.top !== window.self) return { status: "open-in-new-tab" };
  const firebaseConfig = config();
  const vapidKey = import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_VAPID_KEY"] as string | undefined;
  if (!firebaseConfig.apiKey || !firebaseConfig.projectId || !firebaseConfig.appId || !firebaseConfig.messagingSenderId || !vapidKey) return { status: "not-configured" };
  if (!("Notification" in window) || !("serviceWorker" in navigator)) return { status: "unsupported" };
  const { getMessaging, getToken, isSupported } = await import("firebase/messaging");
  if (!(await isSupported())) return { status: "unsupported" };
  const permission = Notification.permission === "granted" ? "granted" : requestPermission ? await Notification.requestPermission() : Notification.permission;
  if (permission !== "granted") return { status: "denied" };
  const { initializeApp, getApps } = await import("firebase/app");
  const app = getApps().find(app => app.name === "collections-push") ?? initializeApp(firebaseConfig, "collections-push");
  const query = new URLSearchParams(firebaseConfig).toString();
  const registration = await navigator.serviceWorker.register(`/firebase-messaging-sw.js?${query}`);
  await waitForMessagingWorker(registration);
  const token = await getToken(getMessaging(app), { vapidKey, serviceWorkerRegistration: registration });
  return token ? { status: "registered", token } : { status: "denied" };
}

export async function listenForPush(onMessage: (title: string, body: string) => void): Promise<() => void> {
  if (!("Notification" in window)) return () => {};
  const firebaseConfig = config();
  if (!firebaseConfig.apiKey || !firebaseConfig.appId || !firebaseConfig.projectId || !firebaseConfig.messagingSenderId) return () => {};
  const { isSupported, getMessaging, onMessage: subscribe } = await import("firebase/messaging");
  if (!(await isSupported())) return () => {};
  const { initializeApp, getApps } = await import("firebase/app");
  const app = getApps().find(app => app.name === "collections-push") ?? initializeApp(firebaseConfig, "collections-push");
  return subscribe(getMessaging(app), payload => {
    const title = payload.notification?.title ?? "عملية جديدة";
    const body = payload.notification?.body ?? "افتح صفحة المراجعة.";
    onMessage(title, body);
    // Firebase displays background messages; foreground messages need an explicit system alert.
    showForegroundNotification(title, body, payload.data?.["entryId"] ?? "new-entry").catch(() => {});
  });
}

export async function showForegroundNotification(title: string, body: string, entryId: string): Promise<void> {
  if (!("Notification" in window) || Notification.permission !== "granted" || !("serviceWorker" in navigator)) return;
  const registrations = await navigator.serviceWorker.getRegistrations();
  const registration = registrations.find(registration => {
    const scriptURL = registration.active?.scriptURL;
    return scriptURL && new URL(scriptURL).pathname === "/firebase-messaging-sw.js";
  });
  await registration?.showNotification(title, { body, tag: entryId, icon: "/app-icon-192.png", data: { path: "/review" } });
}