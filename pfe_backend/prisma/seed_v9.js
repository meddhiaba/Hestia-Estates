 

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function clearAllData() {
  console.log('Deleting existing data...');

  await prisma.agentReview.deleteMany({});
  await prisma.propertyReview.deleteMany({});
  await prisma.message.deleteMany({});
  await prisma.conversation.deleteMany({});
  await prisma.answer.deleteMany({});
  await prisma.questionnaireSubmission.deleteMany({});
  await prisma.questionOption.deleteMany({});
  await prisma.question.deleteMany({});
  await prisma.propertyQuestionnaire.deleteMany({});
  await prisma.appointment.deleteMany({});
  await prisma.propertyMedia.deleteMany({});
  await prisma.clientFavoriteProperty.deleteMany({});
  await prisma.clientSearchEvent.deleteMany({});
  await prisma.telegramStartToken.deleteMany({});
  await prisma.passwordResetToken.deleteMany({});
  await prisma.emailVerificationCode.deleteMany({});
  await prisma.auditLog.deleteMany({});
  await prisma.property.deleteMany({});
  await prisma.client.deleteMany({});
  await prisma.agent.deleteMany({});
  await prisma.admin.deleteMany({});

  console.log('Existing data deleted.');
}

function toTimeUtc(hhmm) {
  return new Date(`1970-01-01T${hhmm}:00.000Z`);
}

async function seedAdmin() {
  const password_hash = await bcrypt.hash('Admin1234!', 12);

  const admin = await prisma.admin.create({
    data: {
      email: 'admin@hestia-estate.local',
      password_hash,
      is_super_admin: true,
      status: 'ACTIVE',
    },
  });

  console.log(`Admin created: ${admin.email}`);
  return admin;
}

async function seedAgents() {
  const password_hash = await bcrypt.hash('Agent1234!', 12);

  const agentsData = [
    { first_name: 'Mohamed', last_name: 'Harbaoui', email: 'mohamedharbaoui.hestiaestates@gmail.com', phone: '+21698111001' },
    { first_name: 'Yassmine', last_name: 'Bouaitaa', email: 'yassminebouaitaa.hestiaestates@gmail.com', phone: '+21698111002' },
    { first_name: 'Amine', last_name: 'Triki', email: 'aminetriki.hestiaestates@gmail.com', phone: '+21698111003' },
    { first_name: 'Nour', last_name: 'Jaziri', email: 'nourjaziri.hestiaestates@gmail.com', phone: '+21698111004' },
  ];

  const agents = [];
  for (const data of agentsData) {
    const agent = await prisma.agent.create({
      data: {
        first_name: data.first_name,
        last_name: data.last_name,
        email: data.email,
        phone: data.phone,
        password_hash,
        google_calendar_id: data.email,
        working_days: [1, 2, 3, 4, 5, 6],
        working_hours_start: toTimeUtc('08:00'),
        working_hours_end: toTimeUtc('18:00'),
        timezone: 'Africa/Tunis',
        status: 'ACTIVE',
      },
    });
    agents.push(agent);
    console.log(`Agent created: ${agent.email}`);
  }
  return agents;
}

async function seedClients() {
  const password_hash = await bcrypt.hash('Client1234!', 12);

  const clientsData = [
    { telegram_id: '111111111', first_name: 'Sami', last_name: 'Ben Ali', email: 'sami.benali@example.com', phone: '+21622000001' },
    { telegram_id: '222222222', first_name: 'Fatma', last_name: 'Trabelsi', email: 'fatma.trabelsi@example.com', phone: '+21622000002' },
    { telegram_id: '3999999999', first_name: 'Hestia', last_name: 'Contact', email: 'contact.hestiaestates@gmail.com', phone: '+21655000000' }
  ];

  const clients = [];
  for (const data of clientsData) {
    const client = await prisma.client.create({
      data: {
        ...data,
        password_hash,
      },
    });
    clients.push(client);
    console.log(`Client created: ${client.email}`);
  }
  return clients;
}

async function seedProperties(agents) {
  const getAgent = () => agents[Math.floor(Math.random() * agents.length)].id;

  const propertiesData = [
    {
      title: 'Luxury Villa with Pool in Carthage',
      description: 'Stunning modern villa located in the heart of Carthage with an infinity pool, smart home features, and an unobstructed view of the Mediterranean Sea.',
      transaction_type: 'SALE',
      type: 'VILLA',
      price: 2500000.00,
      address: 'Avenue de la République, Carthage',
      status: 'AVAILABLE',
      gouvernorats: 'TUNIS',
      bathrooms: 4,
      number_floors: 2,
      surface: 650.50,
      features: ['Pool', 'Garden', 'Garage', 'Smart Home', 'Sea View'],
      agent_id: getAgent()
    },
    {
      title: 'Modern S+2 Apartment in Les Berges du Lac',
      description: 'Highly secure, high-standing apartment with imported marble, central heating/AC, and underground parking.',
      transaction_type: 'RENT',
      type: 'APARTMENT',
      price: 2800.00,
      address: 'Lac 2, Tunis',
      status: 'AVAILABLE',
      gouvernorats: 'TUNIS',
      bathrooms: 2,
      number_floors: 1,
      surface: 140.00,
      features: ['Elevator', 'Security', 'Central Heating', 'AC', 'Balcony', 'Parking'],
      agent_id: getAgent()
    },
    {
      title: 'Cozy S+1 in Ennasr 2',
      description: 'Beautifully furnished S+1 apartment located near major amenities in Ennasr 2. Perfect for a young professional.',
      transaction_type: 'RENT',
      type: 'APARTMENT',
      price: 1200.00,
      address: 'Avenue Hedi Nouira, Ennasr 2',
      status: 'AVAILABLE',
      gouvernorats: 'ARIANA',
      bathrooms: 1,
      number_floors: 1,
      surface: 75.00,
      features: ['Furnished', 'AC', 'Elevator'],
      agent_id: getAgent()
    },
    {
      title: 'Spacious Family House in Sousse (Khezama)',
      description: 'Traditional yet modernized Tunisian house with a large courtyard, fruit trees, and multiple spacious rooms.',
      transaction_type: 'SALE',
      type: 'HOUSE',
      price: 850000.00,
      address: 'Khezama West, Sousse',
      status: 'AVAILABLE',
      gouvernorats: 'SOUSSE',
      bathrooms: 3,
      number_floors: 2,
      surface: 450.00,
      features: ['Garden', 'Courtyard', 'Garage'],
      agent_id: getAgent()
    },
    {
      title: 'Premium Office Space in Centre Urbain Nord',
      description: 'Open-space commercial property ideal for an IT startup. Fibre optic ready, double glazing, and 24/7 building security.',
      transaction_type: 'RENT',
      type: 'COMMERCIAL',
      price: 4500.00,
      address: 'Centre Urbain Nord, Tunis',
      status: 'AVAILABLE',
      gouvernorats: 'TUNIS',
      bathrooms: 2,
      number_floors: 1,
      surface: 200.00,
      features: ['Fibre Optic', 'Open Space', 'Security', 'Parking'],
      agent_id: getAgent()
    },
    {
      title: 'Agricultural Land in Nabeul',
      description: 'Fertile land planted with olive and citrus trees. Accessible by paved road, includes a small guardian house and well.',
      transaction_type: 'SALE',
      type: 'LAND',
      price: 600000.00,
      address: 'Route de Grombalia, Nabeul',
      status: 'AVAILABLE',
      gouvernorats: 'NABEUL',
      bathrooms: 0,
      number_floors: 0,
      surface: 15000.00,
      features: ['Water Well', 'Trees', 'Fenced'],
      agent_id: getAgent()
    },
    {
      title: 'Beachfront Duplex in Hammamet',
      description: 'Beautifully designed duplex offering direct access to the beach. 3 bedrooms, large terrace, and stunning sunrise views.',
      transaction_type: 'SALE',
      type: 'APARTMENT',
      price: 1200000.00,
      address: 'Hammamet Sud',
      status: 'UNDER_OFFER',
      gouvernorats: 'NABEUL',
      bathrooms: 3,
      number_floors: 2,
      surface: 220.00,
      features: ['Beachfront', 'Terrace', 'Sea View'],
      agent_id: getAgent()
    },
    {
      title: 'Affordable Studio in Bardo',
      description: 'Small but practical unfurnished studio near the Bardo Museum and metro station. Ideal for students.',
      transaction_type: 'RENT',
      type: 'APARTMENT',
      price: 600.00,
      address: 'Le Bardo',
      status: 'AVAILABLE',
      gouvernorats: 'TUNIS',
      bathrooms: 1,
      number_floors: 1,
      surface: 45.00,
      features: ['Metro Access'],
      agent_id: getAgent()
    }
  ];

  const properties = [];
  for (const data of propertiesData) {
    const property = await prisma.property.create({ data });
    properties.push(property);
    console.log(`Property created: ${property.title}`);
    
    await seedMediaForProperty(property);
  }
  return properties;
}

async function seedMediaForProperty(property) {
  const images = [
    { url: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80', area: 'EXTERIOR' },
    { url: 'https://images.unsplash.com/photo-1600607687931-cebf0746e50e?w=800&q=80', area: 'LIVING_ROOM' },
    { url: 'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?w=800&q=80', area: 'KITCHEN' },
    { url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800&q=80', area: 'BEDROOM' }
  ];

  for (let i = 0; i < images.length; i++) {
    await prisma.propertyMedia.create({
      data: {
        property_id: property.id,
        storage_key: `mock_${property.id}_${i}`,
        url: images[i].url,
        kind: 'IMAGE_2D',
        area: images[i].area,
        is_cover: i === 0,
        sort_order: i
      }
    });
  }
}

async function seedAppointments(clients, properties) {
  const client = clients.find(c => c.first_name === 'Hestia') || clients[0];
  const property = properties[0];

  const appointment = await prisma.appointment.create({
    data: {
      start_time: new Date(Date.now() + 86400000), 
      end_time: new Date(Date.now() + 90000000), 
      status: 'CONFIRMED',
      agent_id: property.agent_id,
      client_id: client.id,
      property_id: property.id,
      meet_link: 'https://meet.google.com/mock-link'
    }
  });

  console.log(`Appointment created for Client: ${client.first_name} on Property: ${property.title}`);
  return appointment;
}

async function seedAnalytics(clients, properties) {
  const client = clients.find(c => c.first_name === 'Hestia') || clients[0];
  
  await prisma.clientSearchEvent.create({
    data: {
      client_id: client.id,
      event_type: 'SEARCH',
      search_text: 'villa avec piscine Tunis',
      transaction_type: 'SALE',
      type: 'VILLA',
      gouvernorats: 'TUNIS'
    }
  });

  await prisma.clientFavoriteProperty.create({
    data: {
      client_id: client.id,
      property_id: properties[0].id
    }
  });
  
  console.log('Analytics/AI signals seeded.');
}

async function main() {
  console.log('Starting V9 seed...');

  await clearAllData();

  await seedAdmin();
  const agents = await seedAgents();
  const clients = await seedClients();
  const properties = await seedProperties(agents);
  await seedAppointments(clients, properties);
  await seedAnalytics(clients, properties);

  console.log('');
  console.log('Seed completed successfully.');
  console.log('');

  console.log('================ ADMIN ================');
  console.log('Email: admin@hestia-estate.local');
  console.log('Password: Admin1234!');
  console.log('');

  console.log('================ AGENTS ================');
  console.log('mohamedharbaoui.hestiaestates@gmail.com => Agent1234!');
  console.log('yassminebouaitaa.hestiaestates@gmail.com => Agent1234!');
  console.log('aminetriki.hestiaestates@gmail.com => Agent1234!');
  console.log('nourjaziri.hestiaestates@gmail.com => Agent1234!');
  console.log('');

  console.log('================ CLIENTS ================');
  console.log('contact.hestiaestates@gmail.com => Client1234!');
  console.log('sami.benali@example.com => Client1234!');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
