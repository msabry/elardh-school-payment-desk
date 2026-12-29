export type NotificationStatus = "sent" | "not-needed" | "no-devices" | "failed";

const ACCOUNTANT_ROLES = ["accountant1", "accountant2"];

function roleOf(rows: string[][], email: string): string {
  const sender = email.trim().toLowerCase();
  return rows.find(row => (row[0] ?? "").trim().toLowerCase() === sender)?.[2]?.trim().toLowerCase() ?? "";
}

export function isAccountant(rows: string[][], email: string): boolean {
  return ACCOUNTANT_ROLES.includes(roleOf(rows, email));
}

// Each accountant is alerted when the other records an entry; an unlisted sender alerts no one.
export function notificationRecipients(rows: string[][], senderEmail: string): string[] {
  const sender = senderEmail.trim().toLowerCase();
  const role = roleOf(rows, senderEmail);
  if (!sender || !ACCOUNTANT_ROLES.includes(role)) return [];
  const target = role === "accountant1" ? "accountant2" : "accountant1";
  return [...new Set(rows.filter(row => (row[2] ?? "").trim().toLowerCase() === target)
    .map(row => (row[0] ?? "").trim().toLowerCase()).filter(email => email && email !== sender))];
}

export function senderRoleLabel(rows: string[][], senderEmail: string): string {
  return roleOf(rows, senderEmail) === "accountant2" ? "المحاسب الثاني" : "المحاسب الأول";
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
