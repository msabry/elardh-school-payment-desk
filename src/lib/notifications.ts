export type NotificationStatus = "sent" | "not-needed" | "no-devices" | "failed";

export function notificationRecipients(rows: string[][], senderEmail: string): string[] {
  const sender = senderEmail.trim().toLowerCase();
  const role = rows.find(row => (row[0] ?? "").trim().toLowerCase() === sender)?.[2]?.trim().toLowerCase();
  if (!sender || role !== "accountant1") return [];
  return [...new Set(rows.filter(row => (row[2] ?? "").trim().toLowerCase() === "accountant2")
    .map(row => (row[0] ?? "").trim().toLowerCase()).filter(email => email && email !== sender))];
}

export function stalePushToken(status: number, body: string): boolean {
  try {
    const parsed = JSON.parse(body);
    return (status === 404 || status === 400) && parsed.error?.details?.some(
      (detail: { errorCode?: string; "@type"?: string }) =>
        detail["@type"] === "type.googleapis.com/google.firebase.fcm.v1.FcmError" &&
        ["UNREGISTERED", "INVALID_ARGUMENT"].includes(detail.errorCode ?? ""),
    ) === true;
  } catch { return false; }
}