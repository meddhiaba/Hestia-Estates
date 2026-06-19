const { body } = require("express-validator");
const { EMAIL_NORMALIZE_OPTIONS } = require("./emailNormalization");

const RESEND_FLOWS = {
  REGISTER: "REGISTER",
  LOGIN: "LOGIN",
  GOOGLE: "GOOGLE",
};

// Returns flow.
function getFlow(req) {
  return String(req?.body?.flow || "")
    .trim()
    .toUpperCase();
}

const registerValidation = [
  body("first_name")
    .notEmpty()
    .withMessage("Le prenom est requis")
    .isLength({ min: 2, max: 100 })
    .withMessage("Le prenom doit contenir entre 2 et 100 caracteres"),
  body("last_name")
    .notEmpty()
    .withMessage("Le nom est requis")
    .isLength({ min: 2, max: 100 })
    .withMessage("Le nom doit contenir entre 2 et 100 caracteres"),
  body("email")
    .notEmpty()
    .withMessage("L'email est requis")
    .bail()
    .isEmail()
    .withMessage("L'email doit etre valide")
    .normalizeEmail(EMAIL_NORMALIZE_OPTIONS),
  body("phone")
    .notEmpty()
    .withMessage("Le numero de telephone est requis")
    .bail()
    .isMobilePhone("any")
    .withMessage("Le numero de telephone doit etre valide"),
  body("password")
    .notEmpty()
    .withMessage("Le mot de passe est requis")
    .isLength({ min: 8, max: 255 })
    .withMessage("Le mot de passe doit contenir au moins 8 caracteres"),
  body("verification_code")
    .optional()
    .isString()
    .withMessage("Le code de verification doit etre une chaine")
    .isLength({ min: 4, max: 12 })
    .withMessage("Le code de verification est invalide"),
];

const loginValidation = [
  body().custom((_, { req }) => {
    if (!req.body.email && !req.body.telegram_id) {
      throw new Error("Please provide 'email' or 'telegram_id'.");
    }
    return true;
  }),
  body("email")
    .optional()
    .isEmail()
    .withMessage("L'email doit etre valide")
    .normalizeEmail(EMAIL_NORMALIZE_OPTIONS),
  body("telegram_id")
    .optional()
    .isString()
    .withMessage("L'ID Telegram doit etre une chaine"),
  body("password").notEmpty().withMessage("Le mot de passe est requis").isString(),
  body("verification_code")
    .optional()
    .isString()
    .withMessage("Le code de verification doit etre une chaine")
    .isLength({ min: 4, max: 12 })
    .withMessage("Le code de verification est invalide"),
];

const googleLoginValidation = [
  body("id_token")
    .notEmpty()
    .withMessage("Google ID token is required")
    .isString()
    .withMessage("Google ID token must be a string"),
  body("phone")
    .optional({ nullable: true })
    .isString()
    .withMessage("Phone must be a string")
    .trim()
    .isLength({ min: 6, max: 32 })
    .withMessage("Phone must contain between 6 and 32 characters"),
  body("verification_code")
    .optional()
    .isString()
    .withMessage("Le code de verification doit etre une chaine")
    .isLength({ min: 4, max: 12 })
    .withMessage("Le code de verification est invalide"),
];

const resendCodeValidation = [
  body("flow")
    .notEmpty()
    .withMessage("Le flow est requis")
    .bail()
    .isString()
    .withMessage("Le flow doit etre une chaine")
    .bail()
    .customSanitizer((value) => String(value || "").trim().toUpperCase())
    .isIn(Object.values(RESEND_FLOWS))
    .withMessage("Le flow doit etre REGISTER, LOGIN ou GOOGLE"),

  body().custom((_, { req }) => {
    const flow = getFlow(req);

    if (flow === RESEND_FLOWS.REGISTER) {
      if (!req.body?.first_name || !String(req.body.first_name).trim()) {
        throw new Error("Le prenom est requis pour REGISTER.");
      }
      if (!req.body?.last_name || !String(req.body.last_name).trim()) {
        throw new Error("Le nom est requis pour REGISTER.");
      }
      if (!req.body?.email || !String(req.body.email).trim()) {
        throw new Error("L'email est requis pour REGISTER.");
      }
      if (!req.body?.phone || !String(req.body.phone).trim()) {
        throw new Error("Le numero de telephone est requis pour REGISTER.");
      }
      if (!req.body?.password || !String(req.body.password).trim()) {
        throw new Error("Le mot de passe est requis pour REGISTER.");
      }
    }

    if (flow === RESEND_FLOWS.LOGIN) {
      if (!req.body?.email && !req.body?.telegram_id) {
        throw new Error("Please provide 'email' or 'telegram_id' for LOGIN.");
      }
      if (!req.body?.password || !String(req.body.password).trim()) {
        throw new Error("Le mot de passe est requis pour LOGIN.");
      }
    }

    if (flow === RESEND_FLOWS.GOOGLE && !req.body?.id_token) {
      throw new Error("Google ID token is required for GOOGLE flow.");
    }

    return true;
  }),

  body("first_name")
    .if((_, { req }) => getFlow(req) === RESEND_FLOWS.REGISTER)
    .isLength({ min: 2, max: 100 })
    .withMessage("Le prenom doit contenir entre 2 et 100 caracteres"),
  body("last_name")
    .if((_, { req }) => getFlow(req) === RESEND_FLOWS.REGISTER)
    .isLength({ min: 2, max: 100 })
    .withMessage("Le nom doit contenir entre 2 et 100 caracteres"),
  body("email")
    .if((_, { req }) => [RESEND_FLOWS.REGISTER, RESEND_FLOWS.LOGIN].includes(getFlow(req)))
    .optional()
    .isEmail()
    .withMessage("L'email doit etre valide")
    .normalizeEmail(EMAIL_NORMALIZE_OPTIONS),
  body("phone")
    .if((_, { req }) => getFlow(req) === RESEND_FLOWS.REGISTER)
    .optional()
    .isMobilePhone("any")
    .withMessage("Le numero de telephone doit etre valide"),
  body("phone")
    .if((_, { req }) => getFlow(req) === RESEND_FLOWS.GOOGLE)
    .optional({ nullable: true })
    .isString()
    .withMessage("Phone must be a string")
    .trim()
    .isLength({ min: 6, max: 32 })
    .withMessage("Phone must contain between 6 and 32 characters"),
  body("password")
    .if((_, { req }) => getFlow(req) === RESEND_FLOWS.LOGIN)
    .isString()
    .withMessage("Le mot de passe est requis"),
  body("password")
    .if((_, { req }) => getFlow(req) === RESEND_FLOWS.REGISTER)
    .isLength({ min: 8, max: 255 })
    .withMessage("Le mot de passe doit contenir au moins 8 caracteres"),
  body("telegram_id")
    .if((_, { req }) => getFlow(req) === RESEND_FLOWS.LOGIN)
    .optional()
    .isString()
    .withMessage("L'ID Telegram doit etre une chaine"),
  body("id_token")
    .if((_, { req }) => getFlow(req) === RESEND_FLOWS.GOOGLE)
    .isString()
    .withMessage("Google ID token must be a string"),
];

module.exports = { registerValidation, loginValidation, googleLoginValidation, resendCodeValidation };
