import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, dayIn, hourIn, streaks, weekOf } from '../utils/days';

test('a day follows the user clock, not the server clock', () => {
  const late = new Date('2027-01-31T20:00:00Z');
  assert.equal(dayIn('Asia/Kolkata', late), '2027-02-01');
  assert.equal(dayIn('America/New_York', late), '2027-01-31');
  assert.equal(dayIn('Not/AZone', late), '2027-01-31');
  assert.equal(hourIn('Asia/Kolkata', new Date('2027-01-31T18:30:00Z')), 0);
});

test('day arithmetic crosses months, and weeks start on Monday', () => {
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(weekOf('2027-01-03'), '2026-12-28');
  assert.equal(weekOf('2027-01-04'), '2027-01-04');
});

test('daily streaks', () => {
  const days = ['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-05', '2027-01-06'];
  assert.deepEqual(streaks(days, 'daily', '2027-01-06'), { current: 2, longest: 3 });
  assert.deepEqual(streaks(days, 'daily', '2027-01-07'), { current: 2, longest: 3 }, 'still alive before today is logged');
  assert.deepEqual(streaks(days, 'daily', '2027-01-08'), { current: 0, longest: 3 }, 'gone after a missed day');
  assert.deepEqual(streaks([], 'daily', '2027-01-08'), { current: 0, longest: 0 });
});

test('weekly streaks count weeks, however many days were logged', () => {
  const days = ['2027-01-04', '2027-01-06', '2027-01-15', '2027-01-20'];
  assert.deepEqual(streaks(days, 'weekly', '2027-01-29'), { current: 3, longest: 3 });
  assert.deepEqual(streaks(days, 'weekly', '2027-02-01'), { current: 0, longest: 3 });
});
