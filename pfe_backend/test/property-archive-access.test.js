const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const prisma = require('../src/config/prisma');
const propertyService = require('../src/services/property.service');

describe('Property archive access', () => {
  it('rejects agent archive on create', async () => {
    await assert.rejects(
      propertyService.create({
        body: {
          title: 'Demo property',
          price: '150000',
          agent_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          status: 'SOLD',
        },
        files: [],
        staff: { role: 'AGENT', agent: { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' } },
      }),
      (error) => {
        assert.equal(error?.statusCode, 403);
        assert.match(String(error?.message || ''), /Only admins can archive properties/i);
        return true;
      }
    );
  });

  it('rejects agent archive on update', async () => {
    const originalFindUnique = prisma.property.findUnique;

    prisma.property.findUnique = async () => ({
      id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      status: 'AVAILABLE',
      agent_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    });

    try {
      await assert.rejects(
        propertyService.update('cccccccc-cccc-4ccc-8ccc-cccccccccccc', {
          body: { status: 'RENTED' },
          files: [],
          staff: { role: 'AGENT', agent: { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' } },
        }),
        (error) => {
          assert.equal(error?.statusCode, 403);
          assert.match(String(error?.message || ''), /Only admins can archive properties/i);
          return true;
        }
      );
    } finally {
      prisma.property.findUnique = originalFindUnique;
    }
  });

  it('allows admin archive on update', async () => {
    const originalFindUnique = prisma.property.findUnique;
    const originalUpdate = prisma.property.update;
    const originalMediaFindMany = prisma.propertyMedia.findMany;

    const fullProperty = {
      id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      status: 'AVAILABLE',
      agent_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      media_items: [],
      agent: null,
      questionnaire: null,
      deleted_at: null,
    };

    prisma.property.findUnique = async () => fullProperty;
    prisma.property.update = async () => ({
      id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      status: 'SOLD',
    });
    prisma.propertyMedia.findMany = async () => [];

    try {
      const updated = await propertyService.update('dddddddd-dddd-4ddd-8ddd-dddddddddddd', {
        body: { status: 'SOLD' },
        files: [],
        staff: { role: 'ADMIN', admin: { id: 'ffffffff-ffff-4fff-8fff-ffffffffffff' } },
      });

      assert.ok(updated);
    } finally {
      prisma.property.findUnique = originalFindUnique;
      prisma.property.update = originalUpdate;
      prisma.propertyMedia.findMany = originalMediaFindMany;
    }
  });
});
