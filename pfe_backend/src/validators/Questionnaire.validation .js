const { body, param, query } = require('express-validator');

const QUESTION_TYPES = ['TEXT', 'TEXTAREA', 'SINGLE_CHOICE', 'MULTIPLE_CHOICE'];

const questionnaireIdParam = param('questionnaireId').isUUID().withMessage('L\'ID du questionnaire doit etre un UUID valide');

const submissionIdParam = param('submissionId').isUUID().withMessage('L\'ID de la soumission doit etre un UUID valide');

const propertyIdParam = param('propertyId')
  .isUUID()
  .withMessage('propertyId doit etre un UUID valide');


// Validates answers array.
function validateAnswersArray(answers) {
  if (!Array.isArray(answers) || answers.length === 0) {
    throw new Error('Les reponses doivent etre un tableau non vide.');
  }

  answers.forEach((answer, index) => {
    if (!answer.question_id || typeof answer.question_id !== 'string') {
      throw new Error(`answers[${index}]: question_id est requis et doit etre une chaine.`);
    }

    const hasText = answer.text_value !== undefined && answer.text_value !== null;
    const hasSingle = answer.selected_option_id !== undefined && answer.selected_option_id !== null;
    const hasMultiple = Array.isArray(answer.selected_options_ids);

    if (!hasText && !hasSingle && !hasMultiple) {
      throw new Error( `answers[${index}]: au moins un champ de reponse est requis ` + `(text_value, selected_option_id, ou selected_options_ids).`);
    }

    if (hasText && typeof answer.text_value !== 'string') {
      throw new Error(`answers[${index}]: text_value doit etre une chaine.`);
    }

    if (hasSingle && typeof answer.selected_option_id !== 'string') {
      throw new Error(`answers[${index}]: selected_option_id doit etre une chaine.`);
    }

    if (hasMultiple) {
      if (!answer.selected_options_ids.every((id) => typeof id === 'string')) {
        throw new Error(`answers[${index}]: tous les elements de selected_options_ids doivent etre des chaines.`);
      }
    }
  });

  return true;
}

// ─── Validation chains ────────────────────────────────────────────────────────

const submitAnswersValidation = [
  questionnaireIdParam,

  body('property_id').notEmpty().withMessage('property_id est requis.').isUUID().withMessage('property_id doit etre un UUID valide.'),
  body('appointment_id').optional({ nullable: true }).isUUID().withMessage('appointment_id doit etre un UUID valide.'),
  body('answers').notEmpty().withMessage('Les reponses sont requises.').custom(validateAnswersArray),
  body('answers.*.question_id').isUUID().withMessage('Chaque question_id doit etre un UUID valide.'),
  body('answers.*.text_value').optional({ nullable: true }).isString().withMessage('text_value doit etre une chaine.').isLength({ max: 5000 }).withMessage('text_value ne peut pas depasser 5000 caracteres.'),
  body('answers.*.selected_option_id').optional({ nullable: true }).isUUID().withMessage('selected_option_id doit etre un UUID valide.'),
  body('answers.*.selected_options_ids').optional().isArray().withMessage('selected_options_ids doit etre un tableau.').custom((ids) => ids.every((id) => typeof id === 'string' && id.length > 0)).withMessage('Chaque element de selected_options_ids doit etre une chaine non vide.'),
]

const listSubmissionsValidation = [
  questionnaireIdParam,
  query('page').optional().isInt({ min: 1 }).withMessage('page doit etre un entier superieur ou egal a 1.'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('limit doit etre un entier entre 1 et 100.'),
];

const getSubmissionValidation = [
  questionnaireIdParam,
  submissionIdParam,
];

const getPropertyBookingStatusValidation = [
  propertyIdParam,
];

module.exports = {
  submitAnswersValidation,
  listSubmissionsValidation,
  getSubmissionValidation,
  getPropertyBookingStatusValidation,
};
