const bcrypt = require('bcryptjs');

async function seedAdmin(prisma) {
  const adminEmail =
    process.env.admin_email ||
    process.env.SEED_ADMIN_EMAIL ||
    'admin@hestia-estate.local';
  const adminPassword =
    process.env.admin_password ||
    process.env.SEED_ADMIN_PASSWORD ||
    'Admin1234!';

  const passwordHash = await bcrypt.hash(adminPassword, 12);

  const admin = await prisma.admin.upsert({
    where: { email: adminEmail },
    update: {
      password_hash: passwordHash,
      is_super_admin: true,
      status: 'ACTIVE',
    },
    create: {
      email: adminEmail,
      password_hash: passwordHash,
      is_super_admin: true,
      status: 'ACTIVE',
    },
  });

  return admin;
}

module.exports = { seedAdmin };

