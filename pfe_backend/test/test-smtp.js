const nodemailer = require('nodemailer');
require('dotenv').config({ path: '../.env' });

const smtpHost = String(process.env.SMTP_HOST || '').trim();
const smtpPort = Number.parseInt(process.env.SMTP_PORT || '587', 10);
const smtpUser = String(process.env.SMTP_USER || '').replace(/"/g, '').trim();
const smtpPass = String(process.env.SMTP_PASS || '').replace(/"/g, '').trim();

if (!smtpHost || !smtpUser || !smtpPass) {
  console.log('Skipping SMTP smoke helper: SMTP_HOST/SMTP_USER/SMTP_PASS are not fully configured.');
  process.exit(0);
}

const transporter = nodemailer.createTransport({
  host: smtpHost,
  port: smtpPort,
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: smtpUser,
    pass: smtpPass
  }
});

transporter.verify(function(error, success) {
  if (error) {
    console.log("SMTP Error:", error);
    process.exit(1);
  } else {
    console.log("SMTP connection successful! Server is ready to take our messages");
    process.exit(0);
  }
});
