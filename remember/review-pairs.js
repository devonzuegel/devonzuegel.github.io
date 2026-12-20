// Scenario cards share a Notion title stem and end in “ — Base” or “ — Upside”.
export function reviewPair(title = '') {
  const match = /^(.*) — (Base|Upside)$/.exec(title);
  return match ? { key: match[1], scenario: match[2] } : null;
}

export function orderReviewCards(cards) {
  const pairs = new Map();
  for (const card of cards) {
    const pair = reviewPair(card.title);
    if (!pair) continue;
    if (!pairs.has(pair.key)) pairs.set(pair.key, {});
    const members = pairs.get(pair.key);
    members[pair.scenario] ??= card;
  }

  const emitted = new Set();
  const ordered = [];
  for (const card of cards) {
    if (emitted.has(card.id)) continue;
    const pair = reviewPair(card.title);
    const members = pair && pairs.get(pair.key);
    const next = members?.Base && members?.Upside && (card === members.Base || card === members.Upside)
      ? [members.Base, members.Upside] : [card];
    for (const member of next) {
      ordered.push(member);
      emitted.add(member.id);
    }
  }
  return ordered;
}
