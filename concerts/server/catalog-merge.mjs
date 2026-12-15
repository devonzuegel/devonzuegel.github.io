import { mergeEventRecords } from "../shared/event-merge.js";
import { mergeEvents, normalize } from "../shared/core.js";
import { sameVenue } from "../shared/enrichment.js";

function ticketIdentity(value) {
  try {
    const url = new URL(value);
    if (url.hostname === "shotgun.live")
      url.pathname = url.pathname.replace(/^\/[a-z]{2}\/events\//, "/events/");
    for (const key of [...url.searchParams.keys()]) {
      if (/^utm_|^(fbclid|gclid)$/i.test(key)) url.searchParams.delete(key);
    }
    url.hash = "";
    return url.href.replace(/\/$/, "");
  } catch {
    return null;
  }
}

// Reconcile community listings with a verified venue calendar. A venue/date alone
// is never enough: require the same ticket, title, or multiple named performers.
export function mergeCatalogEvents(events) {
  const official = events.filter(
    (event) =>
      event.sourceId === event.venue?.id && !event.provenance?.time?.secondary,
  );
  const replacements = new Map();
  const remaining = [];
  for (const event of events) {
    if (!["19hz-miami", "19hz-bayarea"].includes(event.sourceId)) {
      remaining.push(event);
      continue;
    }
    const candidates = official.filter(
      (other) => other.date === event.date && (sameVenue(event, other) ||
        (other.metro === event.metro && other.venue?.room === "Terrace" &&
          other.venue.id === "19hz-venue-j3d92o" && event.venue?.id === other.venue.id &&
          !event.venue.room)),
    );
    const matches = candidates.filter((other) => {
      const ticket = ticketIdentity(event.ticketUrl);
      if (
        ticket &&
        ticket !== ticketIdentity(other.venue.url) &&
        ticket === ticketIdentity(other.ticketUrl)
      )
        return true;
      if (
        normalize(event.title) === normalize(other.title) &&
        event.time === other.time
      )
        return true;
      if (candidates.length !== 1) return false;
      if (event.venue?.id === "19hz-venue-1myqtss") {
        // The club and promoter often list different ticket links and bill the same night differently.
        const a = normalize(event.title).replace(/^dj /, "");
        const b = normalize(other.title.replace(/\s*\(sold out\)$/i, ""));
        const prefix = a.split(" ").slice(0, 2).join(" ");
        if (a && b && (
          ` ${a} `.includes(` ${b} `) || ` ${b} `.includes(` ${a} `) ||
          (prefix.includes(" ") && b.startsWith(prefix + " "))
        )) return true;
      }
      const title = ` ${normalize(event.title)} `;
      const names = new Set(
        other.artists
          .map((artist) => normalize(artist.name))
          .filter((name) => name.length >= 3),
      );
      return (
        [...names].filter((name) => title.includes(` ${name} `)).length >= 2
      );
    });
    if (matches.length !== 1) {
      remaining.push(event);
      continue;
    }
    const target = mergeEventRecords(replacements.get(matches[0].id) || matches[0], event);
    if (matches[0].venue?.room === "Terrace" && matches[0].venue?.id === "19hz-venue-j3d92o") {
      target.showTime = null;
    }
    replacements.set(target.id, target);
  }
  return mergeEvents(
    remaining.map((event) => replacements.get(event.id) || event),
  );
}
