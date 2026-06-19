 

const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const obj2gltf = require('obj2gltf');

const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

const DEMO_PROPERTY_COUNT = 50;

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

const CLIENTS = [
  { first_name: 'Sami', last_name: 'Ben Ali', email: 'sami.benali@example.com', phone: '+21622000001' },
  { first_name: 'Fatma', last_name: 'Trabelsi', email: 'fatma.trabelsi@example.com', phone: '+21622000002' },
  { first_name: 'Ahmed', last_name: 'Jebali', email: 'ahmed.jebali@example.com', phone: '+21622000003' },
  { first_name: 'Meriem', last_name: 'Kefi', email: 'meriem.kefi@example.com', phone: '+21622000004' },
  { first_name: 'Walid', last_name: 'Mansouri', email: 'walid.mansouri@example.com', phone: '+21622000005' },
  { first_name: 'Rania', last_name: 'Boussetta', email: 'rania.boussetta@example.com', phone: '+21622000006' },
  { first_name: 'Khaled', last_name: 'Hamdi', email: 'khaled.hamdi@example.com', phone: '+21622000007' },
  { first_name: 'Ines', last_name: 'Ayari', email: 'ines.ayari@example.com', phone: '+21622000008' },
  { first_name: 'Youssef', last_name: 'Sfar', email: 'youssef.sfar@example.com', phone: '+21622000009' },
  { first_name: 'Nadine', last_name: 'Masmoudi', email: 'nadine.masmoudi@example.com', phone: '+21622000010' },
  { first_name: 'Hichem', last_name: 'Saidi', email: 'hichem.saidi@example.com', phone: '+21622000011' },
  { first_name: 'Lina', last_name: 'Kchaou', email: 'lina.kchaou@example.com', phone: '+21622000012' },
  { first_name: 'Nour', last_name: 'Mejri', email: 'nour.mejri@example.com', phone: '+21622000013' },
  { first_name: 'Bilel', last_name: 'Mekki', email: 'bilel.mekki@example.com', phone: '+21622000014' },
  { first_name: 'Sirine', last_name: 'Gharbi', email: 'sirine.gharbi@example.com', phone: '+21622000015' },
  { first_name: 'Hela', last_name: 'Karray', email: 'hela.karray@example.com', phone: '+21622000016' },
  { first_name: 'Zied', last_name: 'Ferjani', email: 'zied.ferjani@example.com', phone: '+21622000017' },
  { first_name: 'Amira', last_name: 'Belhadj', email: 'amira.belhadj@example.com', phone: '+21622000018' },
  { first_name: 'Hedi', last_name: 'Tlili', email: 'hedi.tlili@example.com', phone: '+21622000019' },
  { first_name: 'Hestia', last_name: 'Contact', email: 'contact.hestiaestates@gmail.com', phone: '+21655000000' },
];

const TUNISIA_LOCATIONS = [
  { area: 'La Marsa', gouvernorats: 'TUNIS', lat: 36.8782, lng: 10.3247, streets: ['Avenue Taieb Mhiri', 'Rue du Parc', 'Rue des Jasmins'] },
  { area: 'Carthage', gouvernorats: 'TUNIS', lat: 36.8529, lng: 10.3232, streets: ['Avenue de la Republique', 'Rue Hannibal', 'Rue Didon'] },
  { area: 'Mutuelleville', gouvernorats: 'TUNIS', lat: 36.8241, lng: 10.1712, streets: ['Avenue Alain Savary', 'Rue Niger', 'Rue Iran'] },
  { area: 'El Manar', gouvernorats: 'TUNIS', lat: 36.8193, lng: 10.1356, streets: ['Avenue Mongi Slim', 'Rue Ibn Khaldoun', 'Rue de la Faculte'] },
  { area: 'Le Bardo', gouvernorats: 'TUNIS', lat: 36.8092, lng: 10.1446, streets: ['Avenue 20 Mars', 'Rue du Bardo', 'Rue de la Medina'] },
  { area: 'Lac 1', gouvernorats: 'TUNIS', lat: 36.8378, lng: 10.2438, streets: ['Rue du Lac Biwa', 'Rue du Lac Victoria', 'Rue du Lac Constance'] },
  { area: 'Lac 2', gouvernorats: 'TUNIS', lat: 36.8451, lng: 10.2744, streets: ['Rue du Lac Turkana', 'Rue du Lac Erie', 'Rue du Lac Ontario'] },
  { area: 'Ennasr 2', gouvernorats: 'ARIANA', lat: 36.8604, lng: 10.1618, streets: ['Avenue Hedi Nouira', 'Rue des Orangers', 'Rue de la Poste'] },
  { area: 'Menzah 9', gouvernorats: 'ARIANA', lat: 36.8455, lng: 10.1648, streets: ['Avenue de l Independance', 'Rue des Ecoles', 'Rue des Roses'] },
  { area: 'Raoued', gouvernorats: 'ARIANA', lat: 36.9256, lng: 10.2951, streets: ['Route de Raoued', 'Rue de la Plage', 'Rue Sidi Amor'] },
  { area: 'Hammamet', gouvernorats: 'NABEUL', lat: 36.4019, lng: 10.6215, streets: ['Avenue des Nations Unies', 'Rue de la Marina', 'Rue du Theatre'] },
  { area: 'Nabeul Centre', gouvernorats: 'NABEUL', lat: 36.4561, lng: 10.7376, streets: ['Avenue Habib Bourguiba', 'Rue de Sousse', 'Rue de la Corniche'] },
  { area: 'Kelibia', gouvernorats: 'NABEUL', lat: 36.8477, lng: 11.0945, streets: ['Avenue Farhat Hached', 'Rue du Port', 'Rue de la Forteresse'] },
  { area: 'Khezama', gouvernorats: 'SOUSSE', lat: 35.8437, lng: 10.6084, streets: ['Avenue Yasser Arafat', 'Rue de Khezama', 'Rue des Palmiers'] },
  { area: 'Sahloul', gouvernorats: 'SOUSSE', lat: 35.8254, lng: 10.5902, streets: ['Avenue Ibn Sina', 'Rue Sahloul', 'Rue de l Hopital'] },
  { area: 'Monastir Centre', gouvernorats: 'MONASTIR', lat: 35.7643, lng: 10.8113, streets: ['Avenue Habib Bourguiba', 'Rue de la Medina', 'Rue du Ribat'] },
  { area: 'Skanes', gouvernorats: 'MONASTIR', lat: 35.7547, lng: 10.7829, streets: ['Avenue de l Aeroport', 'Rue de la Plage', 'Rue Skanes'] },
  { area: 'Sfax El Jadida', gouvernorats: 'SFAX', lat: 34.7428, lng: 10.7603, streets: ['Avenue Majida Boulila', 'Rue El Jadida', 'Rue de la Gare'] },
  { area: 'Sakiet Ezzit', gouvernorats: 'SFAX', lat: 34.7907, lng: 10.7787, streets: ['Route Sakiet Ezzit', 'Rue de l Industrie', 'Rue Ennajah'] },
  { area: 'Bizerte Centre', gouvernorats: 'BIZERTE', lat: 37.2746, lng: 9.8739, streets: ['Avenue Habib Bougatfa', 'Rue du Port', 'Rue de la Kasbah'] },
  { area: 'Menzel Bourguiba', gouvernorats: 'BIZERTE', lat: 37.1537, lng: 9.7918, streets: ['Avenue de la Liberte', 'Rue de Tunis', 'Rue du Stade'] },
  { area: 'Mahdia Corniche', gouvernorats: 'MAHDIA', lat: 35.5048, lng: 11.0622, streets: ['Avenue Tahar Sfar', 'Rue de la Corniche', 'Rue du Port'] },
  { area: 'Djerba Midoun', gouvernorats: 'MEDENINE', lat: 33.8081, lng: 10.9926, streets: ['Route Midoun', 'Rue de Houmt Souk', 'Rue des Palmiers'] },
  { area: 'Zarzis', gouvernorats: 'MEDENINE', lat: 33.5032, lng: 11.1099, streets: ['Avenue 7 Novembre', 'Rue de la Plage', 'Rue de la Cite'] },
  { area: 'Tozeur Oasis', gouvernorats: 'TOZEUR', lat: 33.9197, lng: 8.1335, streets: ['Avenue Farhat Hached', 'Rue de l Oasis', 'Rue des Dattes'] },
  { area: 'Gabes Centre', gouvernorats: 'GABES', lat: 33.8815, lng: 10.0982, streets: ['Avenue Mohamed Ali', 'Rue de Gabes', 'Rue de l Oasis'] },
  { area: 'Kairouan Medina', gouvernorats: 'KAIROUAN', lat: 35.6781, lng: 10.0963, streets: ['Avenue de la Republique', 'Rue de la Grande Mosquee', 'Rue des Artisans'] },
  { area: 'Zaghouan Centre', gouvernorats: 'ZAGHOUAN', lat: 36.4029, lng: 10.1429, streets: ['Avenue Habib Bourguiba', 'Rue des Sources', 'Rue de la Montagne'] },
  { area: 'Beja Centre', gouvernorats: 'BEJA', lat: 36.7256, lng: 9.1817, streets: ['Avenue de France', 'Rue de Beja', 'Rue El Wifak'] },
  { area: 'Jendouba Centre', gouvernorats: 'JENDOUBA', lat: 36.5025, lng: 8.7802, streets: ['Avenue de la Liberte', 'Rue de Jendouba', 'Rue Ennour'] },
  { area: 'Kef Centre', gouvernorats: 'KEF', lat: 36.1817, lng: 8.7147, streets: ['Avenue Habib Bourguiba', 'Rue de la Kasbah', 'Rue des Martyrs'] },
  { area: 'Gafsa Centre', gouvernorats: 'GAFSA', lat: 34.4311, lng: 8.7757, streets: ['Avenue 14 Janvier', 'Rue de Gafsa', 'Rue Ibn Sina'] },
  { area: 'Sidi Bouzid Centre', gouvernorats: 'SIDI_BOUZID', lat: 35.0382, lng: 9.4866, streets: ['Avenue Habib Bourguiba', 'Rue de la Municipalite', 'Rue de l Union'] },
  { area: 'Tataouine Centre', gouvernorats: 'TATAOUINE', lat: 32.9297, lng: 10.4518, streets: ['Avenue de l Environnement', 'Rue Tataouine', 'Rue Errahma'] },
  { area: 'Manouba Centre', gouvernorats: 'MANOUBA', lat: 36.8111, lng: 10.0941, streets: ['Avenue de l Independance', 'Rue de Manouba', 'Rue de la Gare'] },
  { area: 'Ben Arous Centre', gouvernorats: 'BEN_AROUS', lat: 36.7531, lng: 10.2206, streets: ['Avenue de la Republique', 'Rue Ben Arous', 'Rue des Jardins'] },
  { area: 'Siliana Centre', gouvernorats: 'SILIANA', lat: 36.0849, lng: 9.3708, streets: ['Avenue Habib Bourguiba', 'Rue Siliana', 'Rue des Oliviers'] },
  { area: 'Kasserine Centre', gouvernorats: 'KASSERINE', lat: 35.1676, lng: 8.8365, streets: ['Avenue de la Liberte', 'Rue Kasserine', 'Rue de l Hopital'] },
  { area: 'Kebili Centre', gouvernorats: 'KEBILI', lat: 33.7068, lng: 8.9690, streets: ['Avenue Habib Bourguiba', 'Rue Kebili', 'Rue de l Oasis'] },
];

const TWO_D_MEDIA_URLS = [
  'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1600&q=80',
  'https://images.unsplash.com/photo-1600607687931-cebf0746e50e?w=1600&q=80',
  'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?w=1600&q=80',
  'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1600&q=80',
  'https://images.unsplash.com/photo-1560185007-c5ca9d2c014d?w=1600&q=80',
  'https://images.unsplash.com/photo-1493666438817-866a91353ca9?w=1600&q=80',
  'https://images.unsplash.com/photo-1484154218962-a197022b5858?w=1600&q=80',
  'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=1600&q=80',
];

function seededRng(seed = 20260601) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

function pickWeighted(rng, items) {
  const total = items.reduce((acc, item) => acc + item.weight, 0);
  let cursor = rng() * total;
  for (const item of items) {
    cursor -= item.weight;
    if (cursor <= 0) return item.value;
  }
  return items[items.length - 1].value;
}

function randRange(rng, min, max) {
  return min + rng() * (max - min);
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function toTimeUtc(hhmm) {
  return new Date(`1970-01-01T${hhmm}:00.000Z`);
}

async function clearSeedableData() {
  console.log('Cleaning existing business data (keeping agent/admin emails)...');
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
  console.log('Data cleanup done.');
}

async function ensureAdmin() {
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

  console.log(`Admin ready: ${admin.email}`);
  return admin;
}

async function ensureAgents() {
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
  console.log(`Agents ready: ${agents.length}`);
  return agents;
}

async function seedClients() {
  const passwordHash = await bcrypt.hash('Client1234!', 12);
  const created = [];
  for (let i = 0; i < CLIENTS.length; i += 1) {
    const item = CLIENTS[i];
    const client = await prisma.client.create({
      data: {
        first_name: item.first_name,
        last_name: item.last_name,
        email: item.email,
        phone: item.phone,
        telegram_id: String(100000000 + i),
        password_hash: passwordHash,
      },
    });
    created.push(client);
  }
  console.log(`Clients created: ${created.length}`);
  return created;
}

function getPriceByProfile(rng, type, transactionType) {
  if (transactionType === 'RENT') {
    if (type === 'APARTMENT') return round2(randRange(rng, 650, 3600));
    if (type === 'HOUSE') return round2(randRange(rng, 850, 4500));
    if (type === 'VILLA') return round2(randRange(rng, 2500, 12000));
    if (type === 'COMMERCIAL') return round2(randRange(rng, 1200, 7600));
    return round2(randRange(rng, 1200, 5000));
  }

  if (type === 'APARTMENT') return round2(randRange(rng, 130000, 980000));
  if (type === 'HOUSE') return round2(randRange(rng, 190000, 1450000));
  if (type === 'VILLA') return round2(randRange(rng, 480000, 5200000));
  if (type === 'COMMERCIAL') return round2(randRange(rng, 260000, 3400000));
  return round2(randRange(rng, 90000, 2600000));
}

function getSurfaceByType(rng, type) {
  if (type === 'APARTMENT') return round2(randRange(rng, 55, 210));
  if (type === 'HOUSE') return round2(randRange(rng, 120, 420));
  if (type === 'VILLA') return round2(randRange(rng, 220, 900));
  if (type === 'COMMERCIAL') return round2(randRange(rng, 70, 650));
  return round2(randRange(rng, 400, 12000));
}

function getBathroomsByType(rng, type) {
  if (type === 'LAND') return 0;
  if (type === 'APARTMENT') return Math.max(1, Math.round(randRange(rng, 1, 3)));
  if (type === 'HOUSE') return Math.max(1, Math.round(randRange(rng, 1, 4)));
  if (type === 'VILLA') return Math.max(2, Math.round(randRange(rng, 2, 6)));
  return Math.max(1, Math.round(randRange(rng, 1, 3)));
}

function getFloorsByType(rng, type) {
  if (type === 'LAND') return 0;
  if (type === 'APARTMENT') return 1;
  if (type === 'HOUSE') return Math.max(1, Math.round(randRange(rng, 1, 3)));
  if (type === 'VILLA') return Math.max(1, Math.round(randRange(rng, 1, 3)));
  return Math.max(1, Math.round(randRange(rng, 1, 2)));
}

function buildFeatureList(rng, type, transactionType, area) {
  const common = ['Security', 'Parking', 'Good Location'];
  const apartment = ['Elevator', 'Balcony', 'Central Heating', 'Air Conditioning'];
  const house = ['Garden', 'Garage', 'Terrace', 'Storage Room'];
  const villa = ['Pool', 'Garden', 'Garage', 'Sea View', 'Smart Home', 'Large Terrace'];
  const commercial = ['Open Space', 'Fiber Internet', 'Meeting Room', 'Reception'];
  const land = ['Road Access', 'Water Access', 'Fenced'];

  let pool = common;
  if (type === 'APARTMENT') pool = [...common, ...apartment];
  if (type === 'HOUSE') pool = [...common, ...house];
  if (type === 'VILLA') pool = [...common, ...villa];
  if (type === 'COMMERCIAL') pool = [...common, ...commercial];
  if (type === 'LAND') pool = [...common, ...land];
  if (area.toLowerCase().includes('corniche') || area.toLowerCase().includes('marsa')) {
    pool = [...pool, 'Sea Nearby'];
  }
  if (transactionType === 'SALE') {
    pool = [...pool, 'Investment Potential'];
  }

  const result = new Set();
  while (result.size < Math.min(6, pool.length)) {
    result.add(pick(rng, pool));
  }
  return Array.from(result);
}

function chooseType(rng) {
  return pickWeighted(rng, [
    { value: 'APARTMENT', weight: 38 },
    { value: 'HOUSE', weight: 28 },
    { value: 'VILLA', weight: 14 },
    { value: 'COMMERCIAL', weight: 14 },
    { value: 'LAND', weight: 6 },
  ]);
}

function buildPropertyRecord(rng, index, location, agentId) {
  let type = chooseType(rng);
  let transactionType = rng() < 0.62 ? 'RENT' : 'SALE';
  if (type === 'LAND') transactionType = 'SALE';

  const status = rng() < 0.87 ? 'AVAILABLE' : 'UNDER_OFFER';
  const surface = getSurfaceByType(rng, type);
  const bathrooms = getBathroomsByType(rng, type);
  const numberFloors = getFloorsByType(rng, type);
  const price = getPriceByProfile(rng, type, transactionType);
  const street = pick(rng, location.streets);
  const buildingNo = Math.max(1, Math.round(randRange(rng, 1, 120)));

  const coords = {
    lat: round2(location.lat + randRange(rng, -0.02, 0.02)),
    lng: round2(location.lng + randRange(rng, -0.02, 0.02)),
  };

  const listingToken = String(index + 1).padStart(3, '0');
  const title =
    `[SEED-XL] ${type} ${transactionType === 'RENT' ? 'for rent' : 'for sale'} in ${location.area} #${listingToken}`;

  const description =
    `Well positioned ${type.toLowerCase()} in ${location.area}, ${location.gouvernorats}. `
    + `Good accessibility, practical layout, and suitable for ${transactionType === 'RENT' ? 'long term rent' : 'family purchase'}.`;

  return {
    title,
    description,
    offer_type: 'ACTIVE',
    transaction_type: transactionType,
    type,
    price,
    address: `${street}, ${buildingNo}, ${location.area}, Tunisia`,
    location_coords: coords,
    features: buildFeatureList(rng, type, transactionType, location.area),
    status,
    gouvernorats: location.gouvernorats,
    bathrooms,
    number_floors: numberFloors,
    surface,
    agent_id: agentId,
  };
}

async function ensureSeedAssets() {
  const uploadsRoot = path.resolve(__dirname, '../public/uploads/properties/seed-assets');
  const modelsDir = path.join(uploadsRoot, 'models');
  const panoDir = path.join(uploadsRoot, '360');
  fs.mkdirSync(modelsDir, { recursive: true });
  fs.mkdirSync(panoDir, { recursive: true });

  const sourceObj = 'C:\\Users\\Med Dhia Ben Aouiene\\Downloads\\base.obj';
  const source360 = 'C:\\Users\\Med Dhia Ben Aouiene\\Downloads\\Capture d’écran 2026-04-24 200217.png';

  const targetObj = path.join(modelsDir, 'base.obj');
  const targetGlb = path.join(modelsDir, 'base.glb');
  const targetPano = path.join(panoDir, 'living_room_360.png');

  let objAvailable = false;
  let glbAvailable = false;
  let panoAvailable = false;

  if (fs.existsSync(sourceObj)) {
    fs.copyFileSync(sourceObj, targetObj);
    objAvailable = true;
  }

  if (fs.existsSync(source360)) {
    fs.copyFileSync(source360, targetPano);
    panoAvailable = true;
  }

  if (objAvailable) {
    try {
      const glb = await obj2gltf(targetObj, { binary: true });
      fs.writeFileSync(targetGlb, glb);
      glbAvailable = true;
      console.log('Converted base.obj to base.glb for inline 3D rendering.');
    } catch (error) {
      console.warn('OBJ to GLB conversion failed, using OBJ fallback:', error?.message || error);
    }
  }

  return {
    modelUrl: glbAvailable
      ? '/uploads/properties/seed-assets/models/base.glb'
      : '/uploads/properties/seed-assets/models/base.obj',
    modelMime: glbAvailable ? 'model/gltf-binary' : 'application/octet-stream',
    panoUrl: panoAvailable
      ? '/uploads/properties/seed-assets/360/living_room_360.png'
      : TWO_D_MEDIA_URLS[0],
    panoMime: panoAvailable ? 'image/png' : 'image/jpeg',
    objAvailable,
    glbAvailable,
    panoAvailable,
  };
}

async function seedPropertiesAndMedia(agents) {
  const rng = seededRng(20260601);
  const mediaAssets = await ensureSeedAssets();
  const properties = [];

  for (let i = 0; i < DEMO_PROPERTY_COUNT; i += 1) {
    const location = TUNISIA_LOCATIONS[i % TUNISIA_LOCATIONS.length];
    const agent = agents[i % agents.length];
    const data = buildPropertyRecord(rng, i, location, agent.id);

    const property = await prisma.property.create({ data });
    properties.push(property);

    const twoDData = Array.from({ length: 4 }).map((_, idx) => {
      const mediaUrl = TWO_D_MEDIA_URLS[(i * 3 + idx) % TWO_D_MEDIA_URLS.length];
      const areaByIdx = ['EXTERIOR', 'LIVING_ROOM', 'KITCHEN', 'BEDROOM'][idx];
      return {
        property_id: property.id,
        storage_key: `seed-xl/${property.id}/2d_${idx}.jpg`,
        url: mediaUrl,
        kind: 'IMAGE_2D',
        area: areaByIdx,
        room_label: areaByIdx.replace('_', ' '),
        sort_order: idx,
        is_cover: idx === 0,
        mime_type: 'image/jpeg',
      };
    });

    const panoramic = {
      property_id: property.id,
      storage_key: `seed-xl/${property.id}/${mediaAssets.panoAvailable ? 'pano_360.png' : 'pano_360_fallback.jpg'}`,
      url: mediaAssets.panoUrl,
      kind: 'IMAGE_360',
      area: 'LIVING_ROOM',
      room_label: 'Living Room Panorama',
      sort_order: 50,
      is_cover: false,
      mime_type: mediaAssets.panoMime,
    };

    const model = {
      property_id: property.id,
      storage_key: `seed-xl/${property.id}/${mediaAssets.glbAvailable ? 'base.glb' : 'base.obj'}`,
      url: mediaAssets.modelUrl,
      kind: 'IMAGE_3D',
      area: 'LIVING_ROOM',
      room_label: '3D Model',
      sort_order: 60,
      is_cover: false,
      mime_type: mediaAssets.modelMime,
    };

    await prisma.propertyMedia.createMany({
      data: [...twoDData, panoramic, model],
    });
  }

  console.log(`Properties created: ${properties.length}`);
  return properties;
}

async function seedAppointments(clients, properties) {
  const rng = seededRng(20260602);
  const statuses = ['SCHEDULED', 'CONFIRMED', 'COMPLETED', 'CANCELLED'];

  const total = 80;
  for (let i = 0; i < total; i += 1) {
    const property = pick(rng, properties);
    const client = pick(rng, clients);
    const daysOffset = Math.round(randRange(rng, -20, 30));
    const hour = Math.max(8, Math.min(18, Math.round(randRange(rng, 8, 18))));
    const start = new Date();
    start.setDate(start.getDate() + daysOffset);
    start.setHours(hour, 0, 0, 0);
    const end = new Date(start.getTime() + 60 * 60 * 1000);

    await prisma.appointment.create({
      data: {
        start_time: start,
        end_time: end,
        status: pick(rng, statuses),
        notes: `Seeded appointment ${i + 1}`,
        meet_link: i % 3 === 0 ? `https://meet.google.com/seed-${i}` : null,
        agent_id: property.agent_id,
        client_id: client.id,
        property_id: property.id,
      },
    });
  }

  console.log(`Appointments created: ${total}`);
}

async function seedConversations(clients, properties) {
  const rng = seededRng(20260603);
  const snippets = [
    'Hello, is this property still available?',
    'Can I schedule a visit this week?',
    'What is the final price?',
    'Is there parking in the building?',
    'Can you share more photos please?',
    'Do you accept long term rent?',
  ];

  let count = 0;
  for (const client of clients.slice(0, 16)) {
    const property = pick(rng, properties);
    const conversation = await prisma.conversation.create({
      data: {
        client_id: client.id,
        property_id: property.id,
        telegram_chat: String(500000000 + count),
        workflow_state: { stage: 'searching', seeded: true },
      },
    });

    await prisma.message.createMany({
      data: [
        {
          conversation_id: conversation.id,
          sender_type: 'CLIENT',
          content: pick(rng, snippets),
          is_read: true,
        },
        {
          conversation_id: conversation.id,
          sender_type: 'BOT',
          content: 'Thanks, I found some options matching your request.',
          is_read: true,
        },
        {
          conversation_id: conversation.id,
          sender_type: 'CLIENT',
          content: pick(rng, snippets),
          is_read: false,
        },
      ],
    });
    count += 1;
  }

  console.log(`Conversations created: ${count}`);
}

async function seedPreferenceSignals(clients, properties) {
  const rng = seededRng(20260604);
  let favorites = 0;
  let searches = 0;

  for (const client of clients) {
    const favoriteBatch = new Set();
    while (favoriteBatch.size < 5) favoriteBatch.add(pick(rng, properties).id);

    for (const propertyId of favoriteBatch) {
      await prisma.clientFavoriteProperty.create({
        data: {
          client_id: client.id,
          property_id: propertyId,
        },
      });
      favorites += 1;
    }

    for (let i = 0; i < 6; i += 1) {
      const property = pick(rng, properties);
      await prisma.clientSearchEvent.create({
        data: {
          client_id: client.id,
          event_type: i % 2 === 0 ? 'SEARCH' : 'VIEW',
          property_id: i % 2 === 0 ? null : property.id,
          search_text:
            i % 2 === 0
              ? `rent ${property.type.toLowerCase()} ${property.gouvernorats?.toLowerCase() || 'tunisia'}`
              : null,
          transaction_type: property.transaction_type,
          type: property.type,
          gouvernorats: property.gouvernorats,
          min_price: null,
          max_price: property.price,
        },
      });
      searches += 1;
    }
  }

  console.log(`Favorites created: ${favorites}`);
  console.log(`Search events created: ${searches}`);
}

async function seedReviews(clients, properties) {
  const appointments = await prisma.appointment.findMany({
    where: { status: 'COMPLETED' },
    include: { property: true },
    take: 30,
    orderBy: { created_at: 'desc' },
  });

  let reviewCount = 0;
  for (let i = 0; i < appointments.length; i += 1) {
    const appt = appointments[i];
    const score = 3 + (i % 3);
    await prisma.propertyReview.upsert({
      where: {
        client_id_property_id: {
          client_id: appt.client_id,
          property_id: appt.property_id,
        },
      },
      update: {
        appointment_id: appt.id,
        score,
        comment: `Seed review ${i + 1} for property quality and location.`,
      },
      create: {
        client_id: appt.client_id,
        property_id: appt.property_id,
        appointment_id: appt.id,
        score,
        comment: `Seed review ${i + 1} for property quality and location.`,
      },
    });
    await prisma.agentReview.upsert({
      where: {
        client_id_agent_id: {
          client_id: appt.client_id,
          agent_id: appt.agent_id,
        },
      },
      update: {
        appointment_id: appt.id,
        score,
        comment: `Seed review ${i + 1} for agent communication.`,
      },
      create: {
        client_id: appt.client_id,
        agent_id: appt.agent_id,
        appointment_id: appt.id,
        score,
        comment: `Seed review ${i + 1} for agent communication.`,
      },
    });
    reviewCount += 2;
  }

  console.log(`Reviews created: ${reviewCount}`);
}

async function seedQuestionnaires(clients, properties) {
  const targets = properties.slice(0, 8);
  let submissionCount = 0;

  for (const property of targets) {
    const questionnaire = await prisma.propertyQuestionnaire.create({
      data: {
        property_id: property.id,
        max_questions: 6,
      },
    });

    const budgetQuestion = await prisma.question.create({
      data: {
        questionnaire_id: questionnaire.id,
        text: 'What is your comfortable budget range?',
        type: 'SINGLE_CHOICE',
        is_required: true,
        order_index: 1,
      },
    });

    const moveInQuestion = await prisma.question.create({
      data: {
        questionnaire_id: questionnaire.id,
        text: 'When do you plan to move in?',
        type: 'SINGLE_CHOICE',
        is_required: true,
        order_index: 2,
      },
    });

    const needsQuestion = await prisma.question.create({
      data: {
        questionnaire_id: questionnaire.id,
        text: 'What features are important for you?',
        type: 'MULTIPLE_CHOICE',
        is_required: false,
        order_index: 3,
      },
    });

    const notesQuestion = await prisma.question.create({
      data: {
        questionnaire_id: questionnaire.id,
        text: 'Any extra notes?',
        type: 'TEXTAREA',
        is_required: false,
        order_index: 4,
      },
    });

    const budgetOptions = await prisma.questionOption.createMany({
      data: [
        { question_id: budgetQuestion.id, text: '< 1000 DT', order_index: 1 },
        { question_id: budgetQuestion.id, text: '1000 - 2000 DT', order_index: 2 },
        { question_id: budgetQuestion.id, text: '2000 - 4000 DT', order_index: 3 },
        { question_id: budgetQuestion.id, text: '> 4000 DT', order_index: 4 },
      ],
    });
    const moveInOptions = await prisma.questionOption.createMany({
      data: [
        { question_id: moveInQuestion.id, text: 'Immediately', order_index: 1 },
        { question_id: moveInQuestion.id, text: 'Within 1 month', order_index: 2 },
        { question_id: moveInQuestion.id, text: 'Within 3 months', order_index: 3 },
      ],
    });
    const needsOptions = await prisma.questionOption.createMany({
      data: [
        { question_id: needsQuestion.id, text: 'Parking', order_index: 1 },
        { question_id: needsQuestion.id, text: 'Elevator', order_index: 2 },
        { question_id: needsQuestion.id, text: 'Garden', order_index: 3 },
        { question_id: needsQuestion.id, text: 'Sea View', order_index: 4 },
      ],
    });

    void budgetOptions;
    void moveInOptions;
    void needsOptions;

    await prisma.property.update({
      where: { id: property.id },
      data: { has_questionnaire: true },
    });

    const relatedAppointments = await prisma.appointment.findMany({
      where: { property_id: property.id },
      take: 2,
      orderBy: { created_at: 'desc' },
    });

    for (const appt of relatedAppointments) {
      const submission = await prisma.questionnaireSubmission.create({
        data: {
          client_id: appt.client_id,
          property_id: property.id,
          appointment_id: appt.id,
        },
      });

      const budgetChoice = await prisma.questionOption.findFirst({
        where: { question_id: budgetQuestion.id },
        orderBy: { order_index: 'asc' },
      });
      const moveChoice = await prisma.questionOption.findFirst({
        where: { question_id: moveInQuestion.id },
        orderBy: { order_index: 'asc' },
      });
      const needChoices = await prisma.questionOption.findMany({
        where: { question_id: needsQuestion.id },
        orderBy: { order_index: 'asc' },
        take: 2,
      });

      await prisma.answer.createMany({
        data: [
          {
            submission_id: submission.id,
            question_id: budgetQuestion.id,
            selected_option_id: budgetChoice ? budgetChoice.id : null,
            selected_options_ids: [],
            text_value: null,
          },
          {
            submission_id: submission.id,
            question_id: moveInQuestion.id,
            selected_option_id: moveChoice ? moveChoice.id : null,
            selected_options_ids: [],
            text_value: null,
          },
          {
            submission_id: submission.id,
            question_id: needsQuestion.id,
            selected_option_id: null,
            selected_options_ids: needChoices.map((o) => o.id),
            text_value: null,
          },
          {
            submission_id: submission.id,
            question_id: notesQuestion.id,
            selected_option_id: null,
            selected_options_ids: [],
            text_value: 'Need calm area and easy transport access.',
          },
        ],
      });

      submissionCount += 1;
    }
  }

  console.log(`Questionnaire submissions created: ${submissionCount}`);
}

async function printSummary() {
  const [
    agents,
    clients,
    properties,
    media,
    appointments,
    conversations,
    messages,
    favorites,
    searches,
    propertyReviews,
    agentReviews,
    questionnaires,
    submissions,
  ] = await Promise.all([
    prisma.agent.count(),
    prisma.client.count(),
    prisma.property.count(),
    prisma.propertyMedia.count(),
    prisma.appointment.count(),
    prisma.conversation.count(),
    prisma.message.count(),
    prisma.clientFavoriteProperty.count(),
    prisma.clientSearchEvent.count(),
    prisma.propertyReview.count(),
    prisma.agentReview.count(),
    prisma.propertyQuestionnaire.count(),
    prisma.questionnaireSubmission.count(),
  ]);

  console.log('');
  console.log('=========== SEED V10 SUMMARY ===========');
  console.log(`Agents: ${agents}`);
  console.log(`Clients: ${clients}`);
  console.log(`Properties: ${properties}`);
  console.log(`Property media: ${media}`);
  console.log(`Appointments: ${appointments}`);
  console.log(`Conversations: ${conversations}`);
  console.log(`Messages: ${messages}`);
  console.log(`Favorites: ${favorites}`);
  console.log(`Search events: ${searches}`);
  console.log(`Property reviews: ${propertyReviews}`);
  console.log(`Agent reviews: ${agentReviews}`);
  console.log(`Questionnaires: ${questionnaires}`);
  console.log(`Questionnaire submissions: ${submissions}`);
  console.log('========================================');
  console.log('');
}

async function main() {
  console.log('Starting seed_v10 (stress dataset)...');
  await clearSeedableData();
  await ensureAdmin();
  const agents = await ensureAgents();
  const clients = await seedClients();
  const properties = await seedPropertiesAndMedia(agents);
  await seedAppointments(clients, properties);
  await seedConversations(clients, properties);
  await seedPreferenceSignals(clients, properties);
  await seedReviews(clients, properties);
  await seedQuestionnaires(clients, properties);
  await printSummary();

  console.log('Seed v10 finished.');
  console.log('');
  console.log('Agent emails preserved:');
  for (const agent of FIXED_AGENTS) {
    console.log(`- ${agent.email}`);
  }
  console.log('');
  console.log('Login shortcuts:');
  console.log('- Admin: admin@hestia-estate.local / Admin1234!');
  console.log('- Agents: same emails as above / Agent1234!');
  console.log('- Contact client: contact.hestiaestates@gmail.com / Client1234!');
}

main()
  .catch((error) => {
    console.error('Seed_v10 failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
