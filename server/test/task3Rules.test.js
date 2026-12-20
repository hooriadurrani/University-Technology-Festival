import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateCharge,refundEntitlement,requiredVenueSeats,isAllowedSession,qualifiesTeam,weightedScore,roundScore2,canEditEvaluation,canWithdrawAfterAttendance} from '../src/task3Rules.js';

test('10 percent discount applies strictly before the registration midpoint',()=>{
 const opening='2027-01-01T04:00:00.000Z',closing='2027-01-01T08:00:00.000Z';
 assert.deepEqual(calculateCharge(1001,opening,closing,'2027-01-01T05:59:59.000Z'),{discountPercent:10,charge:901});
 assert.deepEqual(calculateCharge(1001,opening,closing,'2027-01-01T06:00:00.000Z'),{discountPercent:0,charge:1001});
});
test('refund uses 70 percent for voluntary and 100 percent for organizer withdrawal, halves up',()=>{
 assert.equal(refundEntitlement(101),71);
 assert.equal(refundEntitlement(101,true),101);
});
test('venue seats use advertised places for workshops and four per competition team',()=>{
 assert.equal(requiredVenueSeats('Workshop',12),12);
 assert.equal(requiredVenueSeats('Competition',12),48);
});
test('session boundaries allow half-hours between 09:00 and 18:00 only',()=>{
 assert.equal(isAllowedSession('2027-01-01T04:00:00Z','2027-01-01T05:30:00Z'),true); // 09:00–10:30 PKT
 assert.equal(isAllowedSession('2027-01-01T03:45:00Z','2027-01-01T05:00:00Z'),false);
 assert.equal(isAllowedSession('2027-01-01T13:00:00Z','2027-01-01T13:30:00Z'),false); // after 18:00 PKT
 assert.equal(isAllowedSession('2027-01-01T04:00:00Z','2027-01-02T05:00:00Z'),false);
});
test('captain must be present and required headcount rounds up',()=>{
 assert.equal(qualifiesTeam(['a','b','c','d'],['a','b','c'],'a'),true);
 assert.equal(qualifiesTeam(['a','b','c','d'],['b','c','d'],'a'),false);
 assert.equal(qualifiesTeam(['a','b','c','d'],['a','b','c'],'a'),true);
});
test('weighted score and display rounding use specified weights and two decimals',()=>{
 assert.equal(weightedScore(80,70,90),82.5);
 assert.equal(roundScore2(83.555),83.56);
});
test('evaluation drafts are locked after results publish or event cancellation',()=>{
 const base={format:'Competition',attendanceFinalizedAt:new Date('2027-01-10T09:00:00Z'),canceledAt:null,resultsPublishedAt:null};
 assert.equal(canEditEvaluation(base),true);
 assert.equal(canEditEvaluation({...base,resultsPublishedAt:new Date()}),false);
 assert.equal(canEditEvaluation({...base,canceledAt:new Date()}),false);
 assert.equal(canEditEvaluation({...base,format:'Workshop'}),false);
 assert.equal(canEditEvaluation({...base,attendanceFinalizedAt:null}),false);
});
test('withdrawal cannot change the roster after attendance opens',()=>{
 assert.equal(canWithdrawAfterAttendance({attendanceOpenedAt:null}),true);
 assert.equal(canWithdrawAfterAttendance({attendanceOpenedAt:new Date()}),false);
});
