const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

function loadWorkflow() {
  const filePath = path.join(process.cwd(), 'n8n', 'hestia_estate_one_file_workflow_v2_reschedule_ready .json');
  const raw = fs.readFileSync(filePath, 'utf8');
  const parsed = JSON.parse(raw);
  const workflows = Array.isArray(parsed) ? parsed : [parsed];
  return workflows.find(w => w.name === 'hestia_estate_one_file_workflow_v2_reschedule_ready');
}

function nextNodes(workflow, sourceNode, branchIndex = 0) {
  const connections = workflow.connections?.[sourceNode]?.main;
  if (!Array.isArray(connections)) return [];
  const branch = connections[branchIndex];
  if (!Array.isArray(branch)) return [];
  return branch.map((edge) => edge.node);
}

function assertCalendarResultFlowsToEmailViaMeet(workflow, calendarResultNode) {
  assert.deepEqual(nextNodes(workflow, calendarResultNode, 0), ['Compute Meet Window']);
  assert.deepEqual(nextNodes(workflow, 'Compute Meet Window', 0), ['Has Meet Search Window?']);
  assert.deepEqual(nextNodes(workflow, 'Has Meet Search Window?', 0), ['Get Agent Busy Slots']);
  assert.deepEqual(nextNodes(workflow, 'Has Meet Search Window?', 1), ['Set Google Meet Result - No Slot']);
  assert.deepEqual(nextNodes(workflow, 'Get Agent Busy Slots', 0), ['Select Meet Slot']);
  assert.deepEqual(nextNodes(workflow, 'Select Meet Slot', 0), ['Has Meet Slot?']);
  assert.deepEqual(nextNodes(workflow, 'Has Meet Slot?', 0), ['Create Google Meet Event']);
  assert.deepEqual(nextNodes(workflow, 'Has Meet Slot?', 1), ['Set Google Meet Result - No Slot']);
  assert.deepEqual(nextNodes(workflow, 'Create Google Meet Event', 0), ['Set Google Meet Result']);
  assert.deepEqual(nextNodes(workflow, 'Set Google Meet Result', 0), ['Persist Appointment Integration Links']);
  assert.deepEqual(nextNodes(workflow, 'Set Google Meet Result - No Slot', 0), ['Persist Appointment Integration Links']);
  assert.deepEqual(nextNodes(workflow, 'Persist Appointment Integration Links', 0), ['Has Agent Email?']);
}

test('Workflow side-effects: schedule path is wired correctly', () => {
  const workflow = loadWorkflow();

  assert.deepEqual(nextNodes(workflow, 'Is Cancel Event?', 1), ['Is Reschedule Event?']);
  assert.deepEqual(nextNodes(workflow, 'Is Reschedule Event?', 1), ['Has Calendar Inputs?']);
  assert.deepEqual(nextNodes(workflow, 'Has Calendar Inputs?', 0), ['Create Google Calendar Event']);
  assert.deepEqual(nextNodes(workflow, 'Create Google Calendar Event', 0), ['Set Calendar Result - Created']);
  assertCalendarResultFlowsToEmailViaMeet(workflow, 'Set Calendar Result - Created');
  assert.deepEqual(nextNodes(workflow, 'Has Agent Email?', 0), ['Send Agent Email']);
  assert.deepEqual(nextNodes(workflow, 'Send Agent Email', 0), ['Has Client Email?']);
  assert.deepEqual(nextNodes(workflow, 'Has Client Email?', 0), ['Send Client Email']);
});

test('Workflow side-effects: reschedule path is wired correctly', () => {
  const workflow = loadWorkflow();

  assert.deepEqual(nextNodes(workflow, 'Is Cancel Event?', 1), ['Is Reschedule Event?']);
  assert.deepEqual(nextNodes(workflow, 'Is Reschedule Event?', 0), ['Has Google Event Id?']);
  assert.deepEqual(nextNodes(workflow, 'Has Google Event Id?', 0), ['Update Google Calendar Event']);
  assert.deepEqual(nextNodes(workflow, 'Has Google Event Id?', 1), ['Create Google Calendar Event - Fallback Reschedule']);
  assert.deepEqual(nextNodes(workflow, 'Update Google Calendar Event', 0), ['Set Calendar Result - Updated']);
  assert.deepEqual(nextNodes(workflow, 'Create Google Calendar Event - Fallback Reschedule', 0), ['Set Calendar Result - Fallback Created']);
  assertCalendarResultFlowsToEmailViaMeet(workflow, 'Set Calendar Result - Updated');
  assertCalendarResultFlowsToEmailViaMeet(workflow, 'Set Calendar Result - Fallback Created');
});

test('Workflow side-effects: cancel path is wired correctly', () => {
  const workflow = loadWorkflow();

  assert.deepEqual(nextNodes(workflow, 'Is Cancel Event?', 0), ['Has Google Event Id? (Cancel)']);
  assert.deepEqual(nextNodes(workflow, 'Has Google Event Id? (Cancel)', 0), ['Delete Google Calendar Event']);
  assert.deepEqual(nextNodes(workflow, 'Has Google Event Id? (Cancel)', 1), ['Calendar Skipped']);
  assert.deepEqual(nextNodes(workflow, 'Delete Google Calendar Event', 0), ['Set Calendar Result - Deleted']);
  assert.deepEqual(nextNodes(workflow, 'Set Calendar Result - Deleted', 0), ['Has Agent Email?']);
  assert.deepEqual(nextNodes(workflow, 'Calendar Skipped', 0), ['Has Agent Email?']);
});
