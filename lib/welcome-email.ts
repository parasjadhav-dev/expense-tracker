// The email sent after sign-up. Pure (no network), so it is easy to test.

// The name is typed by the user, so it is escaped before it goes into HTML.
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Keeps a name from adding lines or odd characters to the plain-text version.
function cleanName(name: string | undefined): string {
  return (name ?? "").replace(/[\r\n\t]+/g, " ").trim();
}

// Same look as the reset email: tables and inline styles, because email apps
// ignore most CSS.
const BRAND = "#0f766e";

const STEPS = [
  {
    title: "Add your first expense",
    text: "Type it in, or import a bank or UPI statement as a CSV file.",
  },
  {
    title: "Set your budgets",
    text: "One for the month and one per category, with a warning before you overspend.",
  },
  {
    title: "Add what repeats",
    text: "Put rent and subscriptions under Recurring and they are added every month.",
  },
];

const CURRENCY_NOTE = "Not using rupees? Choose your currency on the Account page.";
const SUMMARY = "Your account is ready. See what you can safely spend today.";

export function welcomeEmail({
  name,
  appUrl,
}: {
  name?: string;
  appUrl: string;
}): { subject: string; text: string; html: string } {
  const who = cleanName(name);
  const greeting = who ? `Hi ${who},` : "Hi,";
  const loginUrl = `${appUrl.replace(/\/+$/, "")}/login`;
  const url = escapeHtml(loginUrl);

  const text = [
    greeting,
    "",
    "Welcome to Expense Tracker. Your account is ready.",
    "",
    "Three steps to get started:",
    ...STEPS.map((step, i) => `${i + 1}. ${step.title}: ${step.text}`),
    "",
    CURRENCY_NOTE,
    "",
    `Log in: ${loginUrl}`,
    "",
    "If you did not create this account, you can ignore this email.",
    "",
    "Expense Tracker",
  ].join("\n");

  const steps = STEPS.map(
    (step, i) => `<tr>
<td width="40" valign="top" style="padding:7px 0;"><div style="width:28px;height:28px;line-height:28px;border-radius:14px;background:#e6f2f0;color:${BRAND};font-size:13px;font-weight:700;text-align:center;">${i + 1}</div></td>
<td valign="top" style="padding:7px 0;font-size:14px;line-height:1.55;color:#3f3f46;"><strong style="color:#18181b;">${escapeHtml(step.title)}</strong><br>${escapeHtml(step.text)}</td>
</tr>`,
  ).join("\n");

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Welcome to Expense Tracker</title>
</head>
<body style="margin:0;padding:0;background:#f3f6f5;">
<div style="display:none;max-height:0;overflow:hidden;">${SUMMARY}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f6f5;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:14px;border:1px solid #e4e4e7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#18181b;">
<tr><td style="padding:28px 32px 8px 32px;font-size:15px;font-weight:600;color:${BRAND};">Expense Tracker</td></tr>
<tr><td style="padding:8px 32px 0 32px;font-size:24px;font-weight:700;line-height:1.3;">Welcome aboard</td></tr>
<tr><td style="padding:16px 32px 0 32px;font-size:15px;line-height:1.6;">${escapeHtml(greeting)}<br><br>Your account is ready. Here are three steps to get started.</td></tr>
<tr><td style="padding:14px 32px 0 32px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${steps}
</table></td></tr>
<tr><td style="padding:22px 32px 8px 32px;">
<a href="${url}" style="display:inline-block;background:${BRAND};color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:13px 26px;border-radius:10px;">Log in and get started</a>
</td></tr>
<tr><td style="padding:8px 32px 0 32px;font-size:13px;line-height:1.6;color:#52525b;">Button not working? Copy this address into your browser:<br><a href="${url}" style="color:${BRAND};word-break:break-all;">${url}</a></td></tr>
<tr><td style="padding:24px 32px 0 32px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;border-radius:10px;"><tr><td style="padding:14px 16px;font-size:13px;line-height:1.6;color:#3f3f46;">${escapeHtml(CURRENCY_NOTE)}</td></tr></table>
</td></tr>
<tr><td style="padding:24px 32px 28px 32px;font-size:12px;line-height:1.6;color:#71717a;">You received this because an Expense Tracker account was created with your email address. If you did not create it, you can ignore this email.</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  return { subject: "Welcome to Expense Tracker", text, html };
}
