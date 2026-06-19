const bcrypt = require('bcryptjs');

const FIXED_AGENTS = [
  {
    first_name: 'Mohamed',
    last_name: 'Harbaoui',
    email: 'mohamedharbaoui.hestiaestates@gmail.com',
    phone: '+21698111001',
  },
  {
    first_name: 'Yassmine',
    last_name: 'Bouaitaa',
    email: 'yassminebouaitaa.hestiaestates@gmail.com',
    phone: '+21698111002',
  },
  {
    first_name: 'Amine',
    last_name: 'Triki',
    email: 'aminetriki.hestiaestates@gmail.com',
    phone: '+21698111003',
  },
  {
    first_name: 'Nour',
    last_name: 'Jaziri',
    email: 'nourjaziri.hestiaestates@gmail.com',
    phone: '+21698111004',
  },
];

function toTimeUtc(hhmm) {
  return new Date(`1970-01-01T${hhmm}:00.000Z`);
}

async function seedAgents(prisma) {
  const passwordHash = await bcrypt.hash('Agent1234!', 12);

  for (const agent of FIXED_AGENTS) {
    await prisma.agent.upsert({
      where: { email: agent.email },
      update: {
        first_name: agent.first_name,
        last_name: agent.last_name,
        phone: agent.phone,
        password_hash: passwordHash,
        google_calendar_id: agent.email,
        working_days: [1, 2, 3, 4, 5, 6],
        working_hours_start: toTimeUtc('08:00'),
        working_hours_end: toTimeUtc('18:00'),
        timezone: 'Africa/Tunis',
        status: 'ACTIVE',
      },
      create: {
        first_name: agent.first_name,
        last_name: agent.last_name,
        email: agent.email,
        phone: agent.phone,
        password_hash: passwordHash,
        google_calendar_id: agent.email,
        working_days: [1, 2, 3, 4, 5, 6],
        working_hours_start: toTimeUtc('08:00'),
        working_hours_end: toTimeUtc('18:00'),
        timezone: 'Africa/Tunis',
        status: 'ACTIVE',
      },
    });
  }

  const agents = await prisma.agent.findMany({
    where: { status: 'ACTIVE' },
    orderBy: { email: 'asc' },
  });

  return agents;
}

module.exports = { seedAgents };

