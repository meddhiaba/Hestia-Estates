const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');

// ─── Response formatter ───────────────────────────────────────────────────────

function formatAnswer(answer) {
  const base = {
    id: answer.id,
    question_id: answer.question_id,
    question_text: answer.question?.text ?? null,
    question_type: answer.question?.type ?? null,
  };

  if (answer.text_value !== null && answer.text_value !== undefined) {
    return { ...base, text_value: answer.text_value };
  }

  if (answer.selected_option_id) {
    const option = answer.question?.options?.find(
      (o) => o.id === answer.selected_option_id
    );

    return {
      ...base,
      selected_option_id: answer.selected_option_id,
      selected_option_text: option?.text ?? null,
    };
  }

  if (
    Array.isArray(answer.selected_options_ids) &&
    answer.selected_options_ids.length > 0
  ) {
    // Handles options.
    const options = (answer.question?.options ?? []).filter((o) =>
      answer.selected_options_ids.includes(o.id)
    );

    return {
      ...base,
      selected_options_ids: answer.selected_options_ids,
      selected_options: options.map((o) => ({
        id: o.id,
        text: o.text,
      })),
    };
  }

  return base;
}

const ACTIVE_UPCOMING_APPOINTMENT_STATUSES = ['SCHEDULED', 'CONFIRMED'];

// Builds active upcoming appointment where.
function buildActiveUpcomingAppointmentWhere({ clientId, propertyId }) {
  return {
    client_id: clientId,
    property_id: propertyId,
    deleted_at: null,
    start_time: {
      gt: new Date(),
    },
    status: {
      in: ACTIVE_UPCOMING_APPOINTMENT_STATUSES,
    },
  };
}

// ─── Service ──────────────────────────────────────────────────────────────────

class QuestionnaireService {
  async submitAnswers({
    questionnaireId,
    clientId,
    propertyId,
    appointmentId,
    answers,
  }) {
    // ── 1. Load questionnaire ──
    const questionnaire = await prisma.propertyQuestionnaire.findUnique({
      where: { id: questionnaireId },
      include: {
        questions: {
          orderBy: { order_index: 'asc' },
        },
      },
    });

    if (!questionnaire) {
      throw ApiError.notFound('Questionnaire not found.');
    }

    if (questionnaire.property_id !== propertyId) {
      throw ApiError.badRequest(
        'Questionnaire does not belong to the specified property.'
      );
    }

    // ── 2. Prevent duplicate questionnaire only when there is an active upcoming appointment ──
    // Business rule:
    // - If the client has an active upcoming appointment AND has already submitted
    //   this property questionnaire before, do not accept a duplicate submission.
    // - If the appointment is past/cancelled/deleted, allow a new submission.
    // - If there is no previous submission, allow submission.
    const [activeUpcomingAppointment, existingSubmission] = await Promise.all([
      prisma.appointment.findFirst({
        where: buildActiveUpcomingAppointmentWhere({ clientId, propertyId }),
        select: {
          id: true,
          start_time: true,
          status: true,
        },
        orderBy: {
          start_time: 'asc',
        },
      }),

      prisma.questionnaireSubmission.findFirst({
        where: {
          client_id: clientId,
          property_id: propertyId,
        },
        select: {
          id: true,
          created_at: true,
        },
        orderBy: {
          created_at: 'desc',
        },
      }),
    ]);

    if (activeUpcomingAppointment && existingSubmission) {
      throw ApiError.conflict(
        'You already have an upcoming appointment for this property.'
      );
    }

    // ── 3. Validate appointment ownership (business rule) ──
    if (appointmentId) {
      const appointment = await prisma.appointment.findUnique({
        where: { id: appointmentId },
        select: { id: true, client_id: true, property_id: true },
      });

      if (!appointment) {
        throw ApiError.notFound('Appointment not found.');
      }

      if (
        appointment.client_id !== clientId ||
        appointment.property_id !== propertyId
      ) {
        throw ApiError.badRequest(
          'Appointment does not match this client or property.'
        );
      }
    }

    // ── 4. Persist submission ──
    const submission = await prisma.$transaction(async (tx) => {
      const newSubmission = await tx.questionnaireSubmission.create({
        data: {
          client_id: clientId,
          property_id: propertyId,
          appointment_id: appointmentId ?? null,
        },
      });

      const questionMap = new Map(
        questionnaire.questions.map((q) => [q.id, q])
      );

      const answerData = answers
        .filter((a) => questionMap.has(a.question_id))
        .map((a) => {
          const question = questionMap.get(a.question_id);

          const row = {
            submission_id: newSubmission.id,
            question_id: a.question_id,
          };

          if (question.type === 'TEXT' || question.type === 'TEXTAREA') {
            row.text_value = a.text_value ?? null;
          } else if (question.type === 'SINGLE_CHOICE') {
            row.selected_option_id = a.selected_option_id ?? null;
          } else if (question.type === 'MULTIPLE_CHOICE') {
            row.selected_options_ids = Array.isArray(
              a.selected_options_ids
            )
              ? a.selected_options_ids
              : [];
          }

          return row;
        });

      await tx.answer.createMany({ data: answerData });

      return newSubmission;
    });

    return {
      id: submission.id,
      property_id: submission.property_id,
      appointment_id: submission.appointment_id,
      created_at: submission.created_at,
    };
  }

  async getPropertyBookingStatus({ clientId, propertyId }) {
    const [activeUpcomingAppointment, existingSubmission] = await Promise.all([
      prisma.appointment.findFirst({
        where: buildActiveUpcomingAppointmentWhere({ clientId, propertyId }),
        select: {
          id: true,
          start_time: true,
          end_time: true,
          status: true,
        },
        orderBy: {
          start_time: 'asc',
        },
      }),

      prisma.questionnaireSubmission.findFirst({
        where: {
          client_id: clientId,
          property_id: propertyId,
        },
        select: {
          id: true,
          appointment_id: true,
          created_at: true,
        },
        orderBy: {
          created_at: 'desc',
        },
      }),
    ]);

    const hasUpcomingAppointment = Boolean(activeUpcomingAppointment);
    const hasQuestionnaireSubmission = Boolean(existingSubmission);

    return {
      hasUpcomingAppointment,
      hasQuestionnaireSubmission,
      shouldSkipQuestionnaire: hasUpcomingAppointment && hasQuestionnaireSubmission,
      appointment: activeUpcomingAppointment
        ? {
            id: activeUpcomingAppointment.id,
            start_time: activeUpcomingAppointment.start_time,
            end_time: activeUpcomingAppointment.end_time,
            status: activeUpcomingAppointment.status,
          }
        : null,
      submission: existingSubmission
        ? {
            id: existingSubmission.id,
            appointment_id: existingSubmission.appointment_id,
            created_at: existingSubmission.created_at,
          }
        : null,
    };
  }

  async listSubmissions({ questionnaireId, page, limit }) {
    const questionnaire = await prisma.propertyQuestionnaire.findUnique({
      where: { id: questionnaireId },
      select: { id: true },
    });

    if (!questionnaire) {
      throw ApiError.notFound('Questionnaire not found.');
    }

    // Handles skip.
    const skip = (page - 1) * limit;

    const [submissions, total] = await prisma.$transaction([
      prisma.questionnaireSubmission.findMany({
        where: {
          appointment: {
            property: {
              questionnaire: { id: questionnaireId },
            },
          },
        },
        skip,
        take: limit,
        orderBy: { created_at: 'desc' },
        include: {
          client: {
            select: {
              id: true,
              first_name: true,
              last_name: true,
              email: true,
              phone: true,
            },
          },
          _count: {
            select: { answers: true },
          },
        },
      }),
      prisma.questionnaireSubmission.count({
        where: {
          appointment: {
            property: {
              questionnaire: { id: questionnaireId },
            },
          },
        },
      }),
    ]);

    return {
      submissions: submissions.map((s) => ({
        id: s.id,
        client: s.client,
        appointment_id: s.appointment_id,
        answer_count: s._count.answers,
        created_at: s.created_at,
      })),
      meta: {
        total,
        page,
        limit,
        total_pages: Math.ceil(total / limit),
      },
    };
  }

  async getSubmission({ questionnaireId, submissionId }) {
    const questionnaire = await prisma.propertyQuestionnaire.findUnique({
      where: { id: questionnaireId },
      select: { id: true, property_id: true },
    });

    if (!questionnaire) {
      throw ApiError.notFound('Questionnaire not found.');
    }

    const submission = await prisma.questionnaireSubmission.findUnique({
      where: { id: submissionId },
      include: {
        client: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            email: true,
            phone: true,
          },
        },
        appointment: {
          select: {
            id: true,
            start_time: true,
            status: true,
          },
        },
        answers: {
          include: {
            question: {
              include: {
                options: {
                  orderBy: { order_index: 'asc' },
                },
              },
            },
          },
        },
      },
    });

    if (!submission) {
      throw ApiError.notFound('Submission not found.');
    }

    if (submission.property_id !== questionnaire.property_id) {
      throw ApiError.notFound(
        'Submission does not belong to this questionnaire.'
      );
    }

    return {
      id: submission.id,
      client: submission.client,
      appointment: submission.appointment,
      property_id: submission.property_id,
      created_at: submission.created_at,
      answers: submission.answers.map(formatAnswer),
    };
  }
}

module.exports = new QuestionnaireService();
