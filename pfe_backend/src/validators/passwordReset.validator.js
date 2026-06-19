const { body } = require("express-validator");
const { EMAIL_NORMALIZE_OPTIONS } = require("./emailNormalization");

const passwordResetRequestValidation = [
  body("email")
    .notEmpty()
    .withMessage("Email is required")
    .isEmail()
    .withMessage("Email must be valid")
    .normalizeEmail(EMAIL_NORMALIZE_OPTIONS),
];

const passwordResetConfirmValidation = [
  body("token")
    .optional()
    .isString()
    .withMessage("Token must be a string")
    .isLength({ min: 40, max: 512 })
    .withMessage("Invalid token format"),
  body("email")
    .optional()
    .isEmail()
    .withMessage("Email must be valid")
    .normalizeEmail(EMAIL_NORMALIZE_OPTIONS),
  body("verification_code")
    .optional()
    .isString()
    .withMessage("Verification code must be a string")
    .isLength({ min: 4, max: 12 })
    .withMessage("Invalid verification code format"),
  body("new_password")
    .notEmpty()
    .withMessage("New password is required")
    .isString()
    .withMessage("Password must be a string")
    .isLength({ min: 8, max: 255 })
    .withMessage("Password must contain at least 8 characters"),
  body().custom((_, { req }) => {
    const token = String(req.body.token || "").trim();
    const email = String(req.body.email || "").trim();
    const code = String(req.body.verification_code || "").trim();
    if (token) return true;
    if (email && code) return true;
    throw new Error("Provide either token, or email + verification_code.");
  }),
];

const staffPasswordResetRequestValidation = [
  body("type")
    .notEmpty()
    .withMessage("Type is required")
    .isIn(["ADMIN", "AGENT"])
    .withMessage("Type must be ADMIN or AGENT"),
  ...passwordResetRequestValidation,
];

const staffPasswordResetConfirmValidation = [
  body("type")
    .notEmpty()
    .withMessage("Type is required")
    .isIn(["ADMIN", "AGENT"])
    .withMessage("Type must be ADMIN or AGENT"),
  ...passwordResetConfirmValidation,
];

module.exports = {
  passwordResetRequestValidation,
  passwordResetConfirmValidation,
  staffPasswordResetRequestValidation,
  staffPasswordResetConfirmValidation,
};
