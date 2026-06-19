type EmailValue = string | null | undefined;

type ComposeEmailOptions = {
  to: EmailValue;
  subject?: string;
  body?: string;
  cc?: EmailValue | EmailValue[];
  bcc?: EmailValue | EmailValue[];
  preferGmail?: boolean;
};

// Normalizes email.
function normalizeEmail(value: EmailValue) {
  if (typeof value !== "string") return "";
  return value.trim();
}

// Normalizes email list.
function normalizeEmailList(value?: EmailValue | EmailValue[]) {
  if (!value) return "";
  const list = Array.isArray(value) ? value : [value];
  return list.map(normalizeEmail).filter(Boolean).join(",");
}

// Handles compose email href.
export function composeEmailHref({
  to,
  subject,
  body,
  cc,
  bcc,
  preferGmail = true,
}: ComposeEmailOptions) {
  const normalizedTo = normalizeEmail(to);
  if (!normalizedTo) return "#";

  if (preferGmail) {
    const gmailParams = new URLSearchParams({
      view: "cm",
      fs: "1",
      tf: "1",
      to: normalizedTo,
    });

    if (subject?.trim()) gmailParams.set("su", subject.trim());
    if (body?.trim()) gmailParams.set("body", body.trim());

    const normalizedCc = normalizeEmailList(cc);
    const normalizedBcc = normalizeEmailList(bcc);
    if (normalizedCc) gmailParams.set("cc", normalizedCc);
    if (normalizedBcc) gmailParams.set("bcc", normalizedBcc);

    return `https://mail.google.com/mail/?${gmailParams.toString()}`;
  }

  const mailtoParams = new URLSearchParams();
  if (subject?.trim()) mailtoParams.set("subject", subject.trim());
  if (body?.trim()) mailtoParams.set("body", body.trim());

  const normalizedCc = normalizeEmailList(cc);
  const normalizedBcc = normalizeEmailList(bcc);
  if (normalizedCc) mailtoParams.set("cc", normalizedCc);
  if (normalizedBcc) mailtoParams.set("bcc", normalizedBcc);

  const query = mailtoParams.toString();
  const encodedTo = encodeURIComponent(normalizedTo);
  return query ? `mailto:${encodedTo}?${query}` : `mailto:${encodedTo}`;
}
