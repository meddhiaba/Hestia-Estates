const { body } = require("express-validator");

const updateAgentOwnProfileValidation = [
  body().custom((_, { req }) => {
    const hasUpdatableField = [
      "first_name",
      "last_name",
      "phone",
      "timezone",
      "remove_photo",
    ].some((field) => req.body[field] !== undefined) || Boolean(req.file);

    if (!hasUpdatableField) {
      throw new Error("Provide at least one field: first_name, last_name, phone, timezone, remove_photo, or photo.");
    }

    return true;
  }),
  body("first_name")
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage("first_name must be between 2 and 100 characters"),
  body("last_name")
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage("last_name must be between 2 and 100 characters"),
  body("phone")
    .optional({ nullable: true })
    .custom((value) => {
      const text = String(value || "").trim();
      if (!text) return true;
      return /^[+0-9()\s-]{6,20}$/.test(text);
    })
    .withMessage("phone must be valid"),
  body("timezone")
    .optional({ nullable: true })
    .isString()
    .withMessage("timezone must be a string")
    .isLength({ max: 100 })
    .withMessage("timezone must not exceed 100 characters"),
  body("remove_photo")
    .optional()
    .isBoolean()
    .withMessage("remove_photo must be a boolean")
    .toBoolean(),
  body("email")
    .optional()
    .custom(() => {
      throw new Error("email cannot be changed by agent profile settings");
    }),
];

const changeAgentOwnPasswordValidation = [
  body("current_password")
    .notEmpty()
    .withMessage("current_password is required")
    .isString()
    .withMessage("current_password must be a string")
    .isLength({ min: 8, max: 255 })
    .withMessage("current_password must be between 8 and 255 characters"),
  body("new_password")
    .notEmpty()
    .withMessage("new_password is required")
    .isString()
    .withMessage("new_password must be a string")
    .isLength({ min: 8, max: 255 })
    .withMessage("new_password must be between 8 and 255 characters"),
  body("new_password").custom((value, { req }) => {
    if (value === req.body.current_password) {
      throw new Error("new_password must be different from current_password");
    }
    return true;
  }),
];

module.exports = {
  updateAgentOwnProfileValidation,
  changeAgentOwnPasswordValidation,
};
