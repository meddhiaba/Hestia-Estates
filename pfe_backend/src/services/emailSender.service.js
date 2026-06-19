const nodemailer = require("nodemailer");

const EMAIL_PURPOSE_LABELS = {
  SIGNUP: "Sign up verification",
  LOGIN: "Login verification",
  PASSWORD_RESET: "Password reset verification",
};

const PURPOSE_HEADLINES = {
  SIGNUP: "Confirm your new Hestia account",
  LOGIN: "Confirm this sign-in attempt",
  PASSWORD_RESET: "Confirm your password reset",
};

const PURPOSE_HELP_TEXT = {
  SIGNUP: "Use this verification code to finish creating your Hestia Estate account.",
  LOGIN: "Use this verification code to securely continue your login.",
  PASSWORD_RESET: "Use this verification code to continue resetting your password.",
};

let transporter = null;

// Parses boolean.
function parseBoolean(value) {
  if (value === undefined || value === null) return null;
  const normalized = String(value).trim().toLowerCase();
  if (["true", "1", "yes", "y", "on"].includes(normalized)) return true;
  if (["false", "0", "no", "n", "off"].includes(normalized)) return false;
  return null;
}

// Parses smtp port.
function parseSmtpPort() {
  const raw = Number(process.env.SMTP_PORT || 587);
  if (!Number.isFinite(raw)) return 587;
  return Math.trunc(raw);
}

// Handles is smtp secure.
function isSmtpSecure() {
  return parseBoolean(process.env.SMTP_SECURE) ?? false;
}

// Handles should reject unauthorized tls.
function shouldRejectUnauthorizedTls() {
  return parseBoolean(process.env.SMTP_TLS_REJECT_UNAUTHORIZED) ?? true;
}

// Handles should use smtp auth.
function shouldUseSmtpAuth() {
  const explicit = parseBoolean(process.env.SMTP_USE_AUTH);
  if (explicit !== null) return explicit;
  return Boolean(String(process.env.SMTP_USER || "").trim() || String(process.env.SMTP_PASS || "").trim());
}

// Handles is debug mode.
function isDebugMode() {
  const explicit = parseBoolean(process.env.EMAIL_OTP_DEBUG);
  if (explicit !== null) return explicit;
  return process.env.NODE_ENV !== "production";
}

// Handles has smtp config.
function hasSmtpConfig() {
  const host = String(process.env.SMTP_HOST || "").trim();
  const hasHost = Boolean(host);
  const hasPort = Number.isFinite(parseSmtpPort()) && parseSmtpPort() > 0;
  if (!hasHost || !hasPort) return false;

  if (!shouldUseSmtpAuth()) return true;

  return Boolean(String(process.env.SMTP_USER || "").trim() && String(process.env.SMTP_PASS || "").trim());
}

// Returns from address.
function getFromAddress() {
  return process.env.EMAIL_FROM || process.env.SMTP_USER || "contact.hestiaestates@gmail.com";
}

// Handles extract email address.
function extractEmailAddress(raw) {
  const value = String(raw || "").trim();
  if (!value) return "";
  const bracketMatch = value.match(/<([^>]+)>/);
  if (bracketMatch?.[1]) return bracketMatch[1].trim().toLowerCase();
  return value.toLowerCase();
}

// Returns contact destination address.
function getContactDestinationAddress() {
  return extractEmailAddress(
    process.env.CONTACT_EMAIL ||
    process.env.EMAIL_CONTACT_TO ||
    process.env.EMAIL_FROM ||
    process.env.SMTP_USER ||
    "contact.hestiaestates@gmail.com"
  );
}

// Escapes html.
function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Formats tnd.
function formatTnd(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return null;
  try {
    return new Intl.NumberFormat("en-TN", {
      style: "currency",
      currency: "TND",
      maximumFractionDigits: 0,
    }).format(parsed);
  } catch {
    return `${Math.round(parsed)} TND`;
  }
}

// Returns transporter.
function getTransporter() {
  if (transporter) return transporter;

  const config = {
    host: process.env.SMTP_HOST,
    port: parseSmtpPort(),
    secure: isSmtpSecure(),
    tls: {
      rejectUnauthorized: shouldRejectUnauthorizedTls(),
    },
  };

  if (shouldUseSmtpAuth()) {
    config.auth = {
      user: String(process.env.SMTP_USER || "").trim(),
      pass: String(process.env.SMTP_PASS || "").trim(),
    };
  }

  transporter = nodemailer.createTransport(config);

  return transporter;
}

// Builds otp email.
function buildOtpEmail({ code, purpose, ttlMinutes }) {
  const label = EMAIL_PURPOSE_LABELS[purpose] || "Verification";
  const headline = PURPOSE_HEADLINES[purpose] || "Verification required";
  const helperText = PURPOSE_HELP_TEXT[purpose] || "Use this code to continue.";
  const escapedCode = String(code || "").replace(/[^0-9A-Za-z]/g, "");

  const subject = `${label} code`;
  const text = [
    "Hestia Estate",
    "",
    headline,
    helperText,
    "",
    `Your verification code is: ${code}`,
    `This code expires in ${ttlMinutes} minute(s).`,
    "",
    "If you did not request this code, you can safely ignore this email.",
  ].join("\n");

  const html = `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0;padding:0;background:#f7f3ec;">
      <tr>
        <td align="center" style="padding:28px 14px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:640px;background:#ffffff;border:1px solid #d8c6a5;border-radius:20px;overflow:hidden;">
            <tr>
              <td style="padding:0;">
                <div style="background:radial-gradient(circle at top left, rgba(85,107,87,0.22), transparent 60%), radial-gradient(circle at 85% 10%, rgba(184,111,82,0.20), transparent 56%), #f7f3ec; padding:24px 26px; border-bottom:1px solid #d8c6a5;">
                  <div style="display:inline-block;font-family:Arial,Helvetica,sans-serif;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#6a645b;padding:6px 12px;border:1px solid #d8c6a5;border-radius:999px;background:#ffffff;">
                    Hestia Estate
                  </div>
                  <h1 style="margin:14px 0 0 0;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1.15;color:#2b2a28;font-weight:700;">
                    ${headline}
                  </h1>
                  <p style="margin:10px 0 0 0;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#6a645b;">
                    ${helperText}
                  </p>
                </div>
              </td>
            </tr>

            <tr>
              <td style="padding:24px 26px;">
                <div style="font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;color:#6a645b;margin-bottom:10px;">
                  Verification code
                </div>

                <div style="border:1px solid #d8c6a5;background:linear-gradient(135deg, rgba(85,107,87,0.08), rgba(184,111,82,0.08));border-radius:14px;padding:14px 16px;">
                  <div style="font-family:'Courier New',Courier,monospace;font-size:34px;line-height:1.1;letter-spacing:8px;font-weight:700;color:#2b2a28;text-align:center;">
                    ${escapedCode}
                  </div>
                </div>

                <div style="margin-top:12px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;color:#6a645b;">
                  This code expires in <strong style="color:#2b2a28;">${ttlMinutes} minute(s)</strong>.
                </div>

                <div style="margin-top:18px;padding-top:14px;border-top:1px solid #efe4d2;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#6a645b;">
                  If you did not request this code, you can safely ignore this email.
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  `;

  return { subject, text, html };
}

// Builds property unavailable email.
function buildPropertyUnavailableEmail({
  clientName,
  propertyTitle,
  propertyAddress,
  unavailableStatus,
  similarProperties,
  listingUrl,
}) {
  const statusLabel = unavailableStatus === "SOLD" ? "sold" : "rented";
  const subject = `Property update: "${propertyTitle}" is now ${statusLabel}`;
  const safeClientName = escapeHtml(clientName || "Client");
  const safePropertyTitle = escapeHtml(propertyTitle || "this property");
  const safeAddress = escapeHtml(propertyAddress || "");
  const safeListingUrl = escapeHtml(listingUrl || "");

  const lines = [];
  lines.push(`Hello ${clientName || "Client"},`);
  lines.push("");
  lines.push(`The property "${propertyTitle}" you booked an appointment for is now ${statusLabel}.`);
  if (propertyAddress) {
    lines.push(`Address: ${propertyAddress}`);
  }
  lines.push("");
  lines.push("Here are similar available properties you may like:");
  if (Array.isArray(similarProperties) && similarProperties.length > 0) {
    for (const item of similarProperties) {
      const price = formatTnd(item.price);
      const priceText = price ? ` - ${price}` : "";
      lines.push(`- ${item.title || "Property"}${priceText}: ${item.url || ""}`);
    }
  } else if (listingUrl) {
    lines.push(`- Browse available alternatives: ${listingUrl}`);
  } else {
    lines.push("- New alternatives will be shared with you shortly.");
  }
  lines.push("");
  lines.push("Thank you,");
  lines.push("Hestia Estate");

  const cardsHtml = Array.isArray(similarProperties) && similarProperties.length > 0
    ? similarProperties
        .map((item) => {
          const title = escapeHtml(item.title || "Property");
          const address = escapeHtml(item.address || "");
          const url = escapeHtml(item.url || "");
          const price = formatTnd(item.price);
          const meta = [price, address].filter(Boolean).join(" - ");
          return `
            <div style="border:1px solid #efe4d2;border-radius:12px;padding:12px;margin:0 0 10px 0;">
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:700;color:#2b2a28;">${title}</div>
              ${meta ? `<div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#6a645b;margin-top:4px;">${escapeHtml(meta)}</div>` : ""}
              ${url ? `<a href="${url}" style="display:inline-block;margin-top:8px;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#556b57;font-weight:700;text-decoration:none;">View property</a>` : ""}
            </div>
          `;
        })
        .join("")
    : `
      <div style="border:1px solid #efe4d2;border-radius:12px;padding:12px;">
        <a href="${safeListingUrl}" style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#556b57;font-weight:700;text-decoration:none;">
          Explore available properties
        </a>
      </div>
    `;

  const html = `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0;padding:0;background:#f7f3ec;">
      <tr>
        <td align="center" style="padding:24px 12px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:640px;background:#fff;border:1px solid #d8c6a5;border-radius:18px;overflow:hidden;">
            <tr>
              <td style="padding:22px 24px;border-bottom:1px solid #efe4d2;background:#f9f5ee;">
                <div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#6a645b;">Hestia Estate</div>
                <h1 style="margin:10px 0 0 0;font-family:Georgia,'Times New Roman',serif;font-size:27px;line-height:1.2;color:#2b2a28;font-weight:700;">Property Status Update</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:22px 24px;">
                <p style="margin:0 0 10px 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.65;color:#2b2a28;">Hello ${safeClientName},</p>
                <p style="margin:0 0 10px 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.65;color:#2b2a28;">
                  The property <strong>"${safePropertyTitle}"</strong> is now <strong>${escapeHtml(statusLabel)}</strong>.
                </p>
                ${safeAddress ? `<p style="margin:0 0 14px 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#6a645b;">Address: ${safeAddress}</p>` : ""}
                <h2 style="margin:14px 0 10px 0;font-family:Arial,Helvetica,sans-serif;font-size:15px;color:#2b2a28;">Similar available properties</h2>
                ${cardsHtml}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  `;

  return {
    subject,
    text: lines.join("\n"),
    html,
  };
}

// Builds consultation request email.
function buildConsultationRequestEmail({
  firstName,
  lastName,
  email,
  phone,
  message,
}) {
  const fullName = [String(firstName || "").trim(), String(lastName || "").trim()]
    .filter(Boolean)
    .join(" ")
    .trim();

  const safeFullName = escapeHtml(fullName || "N/A");
  const safeEmail = escapeHtml(email || "");
  const safePhone = escapeHtml(phone || "Not provided");
  const safeMessage = escapeHtml(message || "").replace(/\r?\n/g, "<br />");

  const subject = `New consultation request from ${fullName || "Website visitor"}`;
  const text = [
    "New consultation request",
    "",
    `Name: ${fullName || "N/A"}`,
    `Email: ${email || "N/A"}`,
    `Phone: ${phone || "Not provided"}`,
    "",
    "Message:",
    String(message || ""),
  ].join("\n");

  const html = `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0;padding:0;background:#f7f3ec;">
      <tr>
        <td align="center" style="padding:24px 12px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:680px;background:#fff;border:1px solid #d8c6a5;border-radius:18px;overflow:hidden;">
            <tr>
              <td style="padding:22px 24px;border-bottom:1px solid #efe4d2;background:#f9f5ee;">
                <div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#6a645b;">Hestia Estate</div>
                <h1 style="margin:10px 0 0 0;font-family:Georgia,'Times New Roman',serif;font-size:27px;line-height:1.2;color:#2b2a28;font-weight:700;">New consultation request</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:22px 24px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.65;color:#2b2a28;">
                  <tr><td style="padding:0 0 8px 0;"><strong>Name:</strong> ${safeFullName}</td></tr>
                  <tr><td style="padding:0 0 8px 0;"><strong>Email:</strong> <a href="mailto:${safeEmail}" style="color:#2f6b3b;text-decoration:underline;">${safeEmail}</a></td></tr>
                  <tr><td style="padding:0 0 14px 0;"><strong>Phone:</strong> ${safePhone}</td></tr>
                </table>
                <div style="border:1px solid #efe4d2;border-radius:12px;padding:12px;background:#fcfaf6;">
                  <div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#6a645b;">Message</div>
                  <p style="margin:8px 0 0 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.65;color:#2b2a28;">${safeMessage || "No message provided."}</p>
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  `;

  return { subject, text, html };
}

class EmailSenderService {
  async _sendMail({ to, subject, text, html, replyTo, debugContext = "" }) {
    const normalizedTo = String(to || "").trim().toLowerCase();
    if (!normalizedTo) {
      throw new Error("Missing recipient email");
    }

    if (!hasSmtpConfig()) {
      console.info(`[email][debug] to=${normalizedTo} subject="${subject}" context=${debugContext} (SMTP not configured)`);
      return { delivered: false, debug: true };
    }

    try {
      const tx = getTransporter();
      await tx.sendMail({
        from: getFromAddress(),
        to: normalizedTo,
        ...(replyTo ? { replyTo: String(replyTo).trim() } : {}),
        subject,
        text,
        html,
      });
      return { delivered: true, debug: false };
    } catch (error) {
      if (isDebugMode()) {
        console.info(
          `[email][debug-fallback] to=${normalizedTo} subject="${subject}" context=${debugContext} error=${error?.message || "unknown"}`
        );
        return { delivered: false, debug: true };
      }
      throw error;
    }
  }

  async sendVerificationCode({ to, code, purpose, ttlMinutes }) {
    const mail = buildOtpEmail({ code, purpose, ttlMinutes });
    return this._sendMail({
      to,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
      debugContext: `otp purpose=${purpose} ttl=${ttlMinutes}m code=${code}`,
    });
  }

  async sendPropertyUnavailableNotice({
    to,
    clientName,
    property,
    unavailableStatus,
    similarProperties = [],
    listingUrl = "",
  }) {
    const mail = buildPropertyUnavailableEmail({
      clientName,
      propertyTitle: property?.title || "Property",
      propertyAddress: property?.address || "",
      unavailableStatus,
      similarProperties,
      listingUrl,
    });

    return this._sendMail({
      to,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
      debugContext: `property_unavailable status=${unavailableStatus} property=${property?.id || ""}`,
    });
  }

  async sendConsultationRequest({ firstName, lastName, email, phone, message }) {
    const to = getContactDestinationAddress();
    const mail = buildConsultationRequestEmail({
      firstName,
      lastName,
      email,
      phone,
      message,
    });

    return this._sendMail({
      to,
      replyTo: email,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
      debugContext: `consultation_request from=${String(email || "").trim().toLowerCase() || "unknown"}`,
    });
  }
}

module.exports = new EmailSenderService();

