'use strict';
const test = require('node:test'), assert=require('node:assert/strict');
const {analyze,durationDays}=require('../lib/context');
const {detectLang}=require('../lib/lang');
const guard=require('../lib/guard');
test('spoken and written intervals are parsed in each supported language',()=>{
  assert.equal(durationDays('two weeks ago'),14);
  assert.equal(durationDays('2 weeks ago'),14);
  assert.equal(durationDays('दो हफ्ते पहले'),14);
  assert.equal(durationDays('दोन आठवडे झाले'),14);
  assert.equal(durationDays('14 days'),14);
  assert.equal(durationDays('watered yesterday'),1);
  assert.equal(durationDays('watered today'),0);
  assert.equal(durationDays('unknown'),null);
});
test('unresolved location and reported interval carry into short follow-up',()=>{
  const history=[{q:'I watered two weeks ago. I live in Hyderabad.',a:'Please confirm the farm location on the map first.'}];
  const x=analyze('Should I water today?',history);
  assert.equal(x.reportedDays,14); assert.equal(x.locationUnverified,true);
  assert.equal(analyze('Should I water today?',history,true).locationUnverified,false);
});
test('code mixed Hindi and Marathi are not forced to the selected language',()=>{
  assert.equal(detectLang('Sugarcane juice kaise niklata hai?', 'mr'),'hi');
  assert.equal(detectLang('Usacha ras kasa kadhu? ahe', 'en'),'mr');
  assert.equal(detectLang('How to extract sugarcane juice?', 'mr'),'en');
});
test('general Q&A cannot produce a plot-specific irrigation decision without facts',()=>{
  assert.ok(guard.check('Irrigate today.',{facts:[],lang:'en'}).reasons.includes('plot_advice_without_facts'));
});
