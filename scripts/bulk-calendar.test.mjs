import test from 'node:test';
import assert from 'node:assert/strict';
import {validDate,nextDay,proposedDays} from './bulk-calendar.mjs';
test('dates are real calendar dates including leap days',()=>{
 assert.equal(validDate('2028-02-29'),true);
 assert.equal(validDate('2027-02-29'),false);
 assert.equal(validDate('2026-13-01'),false);
 assert.equal(nextDay('2026-12-31'),'2027-01-01');
});
test('seven daily dates are booked consecutively',()=>{
 const d=proposedDays(7,'2027-01-04',new Set(),Date.parse('2027-01-01T00:00:00Z'));
 assert.deepEqual(d,['2027-01-04','2027-01-05','2027-01-06','2027-01-07','2027-01-08','2027-01-09','2027-01-10']);
});
test('previously booked days are skipped without double-booking',()=>{
 const busy=new Set(['2027-01-05','2027-01-07']);
 const d=proposedDays(5,'2027-01-04',busy,Date.parse('2027-01-01T00:00:00Z'));
 assert.deepEqual(d,['2027-01-04','2027-01-06','2027-01-08','2027-01-09','2027-01-10']);
 assert.equal(busy.size,7);
});
test('past or imminent 8 AM JST slots are skipped',()=>{
 const d=proposedDays(2,'2027-01-04',new Set(),Date.parse('2027-01-03T23:30:00Z'));
 assert.deepEqual(d,['2027-01-05','2027-01-06']);
});
test('invalid or oversized groups cannot be scheduled',()=>{
 assert.throws(()=>proposedDays(15,'2027-01-04',new Set()));
 assert.throws(()=>proposedDays(7,'2027-02-30',new Set()));
});
