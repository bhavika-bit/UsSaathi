'use strict';
// The reply pipeline: generate N candidates -> deterministic guard -> AI judge -> best-of-N -> fallback to rule-based text if nothing is good enough.
const llm = require('./llm');
const guard = require('./guard');
const rlaif = require('./rlaif');
const THRESHOLD = 3.5;

async function respond({ question, lang, facts, fallbackText, history = [], source = 'farmer', learn = true }) {
  const real = llm.real() && process.env.RLAIF_ENABLED !== '0', pol = rlaif.policy();
  const n = Math.max(1, Math.min(4, Number(process.env.AGENT_CANDIDATES) || (real ? 3 : 1)));
  const sys = llm.systemPrompt(lang, pol.guidelines), user = llm.userPrompt(facts, question, history);
  const gens = (await Promise.all([0.2, 0.5, 0.8, 0.3].slice(0, n).map((t) => llm.complete(sys, user, { temperature: t })))).filter(Boolean);
  if (!gens.length) return { text: fallbackText, meta: { fallback: true, reason: 'llm_unavailable' } };
  const checked = gens.map((g) => ({ text: g.text, g: guard.check(g.text, { facts, question, lang }) }));
  const good = checked.filter((c) => c.g.ok), bad = checked.filter((c) => !c.g.ok);
  if (bad.length) rlaif.bump({ guardRejects: (x) => x + bad.length });
  if (!good.length) { rlaif.bump({ fallbacks: (x) => x + 1 }); return { text: fallbackText, meta: { fallback: true, reason: 'guard:' + bad[0].g.reasons.join(',') } }; }
  if (!real) return { text: good[0].text, meta: { fallback: false, judged: false, policy: pol.version } };

  const scores = await rlaif.judge({ facts, question, lang }, good.map((c) => c.text));
  if (!scores) return { text: good[0].text, meta: { fallback: false, judged: false, policy: pol.version } };
  const ranked = good.map((c, i) => ({ text: c.text, ...scores[i] })).sort((a, b) => b.total - a.total), best = ranked[0], worst = ranked[ranked.length - 1];
  rlaif.bump({ judged: (x) => x + 1, meanScore: (m) => (m == null ? best.total : Math.round((m * 0.95 + best.total * 0.05) * 100) / 100) });
  if (learn && (source === 'synthetic' || source === 'farmer_opt_in')) {
    const pair = { facts, question, lang, source, chosen: best };
    if (bad.length) rlaif.record({ ...pair, rejected: { text: bad[0].text, total: 1 }, rejectedReason: 'guard:' + bad[0].g.reasons.join(',') });
    else if (ranked.length > 1 && best.total - worst.total >= 0.5) rlaif.record({ ...pair, rejected: worst });
  }
  if (best.total < THRESHOLD) { rlaif.bump({ fallbacks: (x) => x + 1 }); return { text: fallbackText, meta: { fallback: true, reason: 'low_score', score: best.total } }; }
  return { text: best.text, meta: { fallback: false, judged: true, score: best.total, candidates: gens.length, policy: pol.version } };
}
module.exports = { respond };
