import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compareWaitingClaims,
  compareEventPriority,
  isMinutePrecision,
  isValidDateOnly,
  threeConsecutiveDates
} from '../src/registrationRules.js';

test('waiting claims rank B before A before C', () => {
  const sameTime = '2026-12-18T10:00:00.000Z';
  const claims = [
    {_id:'c', division:'C', submittedAt:sameTime},
    {_id:'a', division:'A', submittedAt:sameTime},
    {_id:'b', division:'B', submittedAt:sameTime}
  ].sort(compareWaitingClaims);
  assert.deepEqual(claims.map(x => x.division), ['B', 'A', 'C']);
});

test('waiting claims preserve timestamp and submission sequence inside a division', () => {
  const claims = [
    {_id:'b', division:'A', submittedAt:'2026-12-18T10:00:00.000Z', submissionSequence:3},
    {_id:'c', division:'A', submittedAt:'2026-12-18T10:00:00.000Z', submissionSequence:2},
    {_id:'a', division:'A', submittedAt:'2026-12-18T10:00:00.000Z', submissionSequence:1}
  ].sort(compareWaitingClaims);
  assert.deepEqual(claims.map(x => x._id), ['a', 'c', 'b']);
});

test('event priority uses earliest closing then ascending event code text', () => {
  const events = [
    {code:'WEB2', closing:'2026-12-19T10:00:00Z'},
    {code:'COMP9', closing:'2026-12-18T10:00:00Z'},
    {code:'COMP10', closing:'2026-12-18T10:00:00Z'}
  ].sort(compareEventPriority);
  assert.deepEqual(events.map(x => x.code), ['COMP10', 'COMP9', 'WEB2']);
});

test('clock precision is one minute', () => {
  assert.equal(isMinutePrecision('2026-12-18T10:30:00.000Z'), true);
  assert.equal(isMinutePrecision('2026-12-18T10:30:01.000Z'), false);
});

test('festival dates are exactly three consecutive valid dates', () => {
  assert.equal(isValidDateOnly('2027-02-28'), true);
  assert.equal(isValidDateOnly('2027-02-30'), false);
  assert.deepEqual(threeConsecutiveDates('2027-02-28'), ['2027-02-28','2027-03-01','2027-03-02']);
});
