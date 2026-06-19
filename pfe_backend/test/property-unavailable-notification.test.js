const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const prisma = require('../src/config/prisma');
const propertyService = require('../src/services/property.service');
const emailSenderService = require('../src/services/emailSender.service');

describe('Property unavailable notification', () => {
  it('emails each unique upcoming client when property becomes SOLD/RENTED', async () => {
    const originalFrontendUrl = process.env.FRONTEND_URL;
    process.env.FRONTEND_URL = 'http://localhost:3000';

    const originalFindUnique = prisma.property.findUnique;
    const originalUpdate = prisma.property.update;
    const originalFindManyAppointments = prisma.appointment.findMany;
    const originalGetSimilar = propertyService.getSimilar;
    const originalSendUnavailable = emailSenderService.sendPropertyUnavailableNotice;
    const originalMediaFindMany = prisma.propertyMedia.findMany;

    const findUniqueQueue = [
      {
        id: 'property-1',
        title: 'Family House',
        address: 'Ariana',
        status: 'AVAILABLE',
        transaction_type: 'SALE',
        type: 'HOUSE',
        gouvernorats: 'ARIANA',
        media_items: [],
        agent: null,
        questionnaire: null,
        deleted_at: null,
      },
      {
        id: 'property-1',
        title: 'Family House',
        address: 'Ariana',
        status: 'SOLD',
        transaction_type: 'SALE',
        type: 'HOUSE',
        gouvernorats: 'ARIANA',
        media_items: [],
        agent: null,
        questionnaire: null,
        deleted_at: null,
      },
    ];

    const sent = [];

    prisma.property.findUnique = async () => findUniqueQueue.shift() || null;
    prisma.property.update = async () => ({ id: 'property-1' });
    prisma.propertyMedia.findMany = async () => [];
    prisma.appointment.findMany = async () => ([
      {
        id: 'appt-1',
        client_id: 'client-1',
        client: { first_name: 'Alice', last_name: 'One', email: 'alice@example.com' },
      },
      {
        id: 'appt-2',
        client_id: 'client-1',
        client: { first_name: 'Alice', last_name: 'One', email: 'alice@example.com' },
      },
      {
        id: 'appt-3',
        client_id: 'client-2',
        client: { first_name: 'Bob', last_name: 'Two', email: 'bob@example.com' },
      },
      {
        id: 'appt-4',
        client_id: 'client-3',
        client: { first_name: 'No', last_name: 'Email', email: null },
      },
    ]);
    propertyService.getSimilar = async () => ([
      { id: 'similar-1', title: 'Similar A', price: 350000, address: 'Ariana' },
      { id: 'similar-2', title: 'Similar B', price: 370000, address: 'Tunis' },
    ]);
    emailSenderService.sendPropertyUnavailableNotice = async (payload) => {
      sent.push(payload);
      return { delivered: true, debug: false };
    };

    try {
      await propertyService.update('property-1', {
        body: { status: 'SOLD' },
        files: [],
        staff: { role: 'ADMIN', admin: { id: 'admin-1' } },
      });

      assert.equal(sent.length, 2);
      const recipients = sent.map((entry) => entry.to).sort();
      assert.deepEqual(recipients, ['alice@example.com', 'bob@example.com']);
      assert.ok(sent.every((entry) => entry.unavailableStatus === 'SOLD'));
      assert.ok(sent.every((entry) => Array.isArray(entry.similarProperties) && entry.similarProperties.length >= 1));
      assert.ok(sent.every((entry) => String(entry.similarProperties[0].url || '').startsWith('http://localhost:3000/properties/')));
      assert.ok(sent.every((entry) => String(entry.listingUrl || '').includes('/properties?transaction_type=SALE')));
    } finally {
      prisma.property.findUnique = originalFindUnique;
      prisma.property.update = originalUpdate;
      prisma.appointment.findMany = originalFindManyAppointments;
      propertyService.getSimilar = originalGetSimilar;
      emailSenderService.sendPropertyUnavailableNotice = originalSendUnavailable;
      prisma.propertyMedia.findMany = originalMediaFindMany;

      if (originalFrontendUrl === undefined) {
        delete process.env.FRONTEND_URL;
      } else {
        process.env.FRONTEND_URL = originalFrontendUrl;
      }
    }
  });

  it('does not notify when status does not become unavailable', async () => {
    const originalFindUnique = prisma.property.findUnique;
    const originalUpdate = prisma.property.update;
    const originalFindManyAppointments = prisma.appointment.findMany;
    const originalSendUnavailable = emailSenderService.sendPropertyUnavailableNotice;
    const originalMediaFindMany = prisma.propertyMedia.findMany;

    const findUniqueQueue = [
      {
        id: 'property-2',
        title: 'City Apartment',
        address: 'Tunis',
        status: 'AVAILABLE',
        transaction_type: 'RENT',
        type: 'APARTMENT',
        gouvernorats: 'TUNIS',
        media_items: [],
        agent: null,
        questionnaire: null,
        deleted_at: null,
      },
      {
        id: 'property-2',
        title: 'City Apartment Updated',
        address: 'Tunis',
        status: 'AVAILABLE',
        transaction_type: 'RENT',
        type: 'APARTMENT',
        gouvernorats: 'TUNIS',
        media_items: [],
        agent: null,
        questionnaire: null,
        deleted_at: null,
      },
    ];

    let appointmentQueryCalled = false;
    let sendCalled = false;

    prisma.property.findUnique = async () => findUniqueQueue.shift() || null;
    prisma.property.update = async () => ({ id: 'property-2' });
    prisma.propertyMedia.findMany = async () => [];
    prisma.appointment.findMany = async () => {
      appointmentQueryCalled = true;
      return [];
    };
    emailSenderService.sendPropertyUnavailableNotice = async () => {
      sendCalled = true;
      return { delivered: true, debug: false };
    };

    try {
      await propertyService.update('property-2', {
        body: { title: 'City Apartment Updated' },
        files: [],
        staff: { role: 'ADMIN', admin: { id: 'admin-2' } },
      });

      assert.equal(appointmentQueryCalled, false);
      assert.equal(sendCalled, false);
    } finally {
      prisma.property.findUnique = originalFindUnique;
      prisma.property.update = originalUpdate;
      prisma.appointment.findMany = originalFindManyAppointments;
      emailSenderService.sendPropertyUnavailableNotice = originalSendUnavailable;
      prisma.propertyMedia.findMany = originalMediaFindMany;
    }
  });
});
