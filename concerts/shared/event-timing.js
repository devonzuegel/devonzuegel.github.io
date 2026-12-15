export const HOUR = 3600000;

export function wallTime(date, time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "") ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(time || "")) return null;
  const value = Date.parse(date + "T" + time + ":00Z");
  return Number.isFinite(value) ? value : null;
}

export function eventTiming(event) {
  const time = event.showTime || event.time || event.doorsTime;
  const start = wallTime(event.date, time);
  const doors = !event.showTime && (!event.time || event.timeKind === "doors");
  let end = null;
  if (start !== null && event.endAt && event.timezone) {
    try {
      const formatter = new Intl.DateTimeFormat("en-CA", {
        timeZone: event.timezone, year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", hourCycle: "h23",
      });
      const parts = Object.fromEntries(formatter.formatToParts(new Date(event.endAt)).map(p => [p.type, p.value]));
      const candidate = wallTime(parts.year + "-" + parts.month + "-" + parts.day, parts.hour + ":" + parts.minute);
      if (candidate !== null && candidate > start && candidate - start <= 24 * HOUR) end = candidate;
    } catch {
      // Older concert snapshots can contain invalid or absent end metadata.
    }
  }
  return { start, end, doors };
}

export function scheduleTiming(event) {
  const timing = eventTiming(event);
  const {start, end, doors} = timing;
  if (start === null || end !== null) return {...timing, estimated:false};
  const hour = new Date(start).getUTCHours();
  const electronic = event.genres?.some(genre => /^(electronic|house|techno|trance|dance)$/i.test(genre));
  const nightclub = /\bnightclub\b/i.test(event.venue?.name || "");
  const lateNight = hour >= 21 || hour < 4;
  let duration = doors ? 2.5 : 2;
  if (event.eventType === "festival") duration = 6;
  else if (nightclub || (lateNight && electronic)) duration = 4;
  return {...timing, end:start + duration * HOUR, estimated:true};
}

export function clockLabel(value) {
  const date = new Date(value);
  const hour = date.getUTCHours();
  const minute = date.getUTCMinutes();
  return (hour % 12 || 12) + (minute ? ":" + String(minute).padStart(2, "0") : "") + (hour < 12 ? "am" : "pm");
}

// These schedules inform recommendations, not predictions of a particular
// crowd or headliner. Keep the venue rules scoped to comparable dance nights.
const clubGuides = [
  {
    venue: /^zey\s*zey(?: miami)?$/,
    metro: "miami",
    minutes: [60, 120],
    duration: 4,
    reason: "ZeyZey dance nights can start with a warm-up before the featured set.",
    evidence: [
      { name: "ZeyZey’s BAYNK schedule", url: "https://shotgun.live/fr/events/zeyzey-presents-baynk" },
      { name: "ZeyZey’s showcase schedule", url: "https://shotgun.live/en/events/zeyzey-presents-etp-miami-music-week-showcase" },
    ],
  },
  {
    venue: /^1015\s+folsom(?: nightclub)?$/,
    metro: "sf",
    minutes: [60, 120],
    duration: 5,
    reason: "Attendees report headliners often playing after midnight. Check your ticket’s entry cutoff.",
    evidence: [
      { name: "1015 Folsom entry policy", url: "https://1015.com/about" },
      { name: "1015 Folsom attendee reports", url: "https://www.reddit.com/r/AskSF/comments/1ah6fpz/" },
    ],
  },
  {
    venue: /^club space(?: miami| terrace)?$/,
    metro: "miami",
    minutes: [60, 105],
    duration: 5,
    reason: "A later arrival can skip the opening stretch. Terrace sets may run much later; your ticket’s entry window takes priority.",
    evidence: [{ name: "Club Space Terrace schedule", url: "https://www.clubspace.com/" }],
  },
  {
    venue: /^nowadays$/,
    metro: "nyc",
    minutes: [60, 120],
    duration: 5,
    reason: "The overnight party builds after opening. Check set times and the entry window on your ticket.",
    evidence: [{ name: "Nowadays hours and entry", url: "https://nowadays.nyc/about/" }],
    only: /^nonstop\b/i,
  },
];

export function attendanceTiming(event) {
  const {start, end: publishedEnd, doors} = eventTiming(event);
  if (start === null) return null;

  const title = event.title || "";
  const venue = (event.venue?.name || "").trim().toLowerCase();
  const metro = event.venue?.metro || event.metro;
  const hour = new Date(start).getUTCHours();
  const electronic = [...(event.genres || []), ...(event.sourceGenres || [])]
    .some(genre => /electronic|house|techno|trance|dance|drum and bass|jungle/i.test(genre));
  const djSet = /\bdj set\b/i.test(title);
  const layout = event.venue?.layout || "";
  const seated = (/\bseated\b/i.test(layout) && !/\bstanding\b/i.test(layout)) ||
    /\b(seated|recital|symphony|philharmonic|orchestra|opera|classical|chamber music)\b/i.test(
      [title, venue, ...(event.genres || [])].filter(Boolean).join(" "),
    );
  const liveFormat = /\b(sunset show|listening session|in concert|live band)\b/i.test(title) ||
    /\(live\)/i.test(title);
  const guide = clubGuides.find(item => item.metro === metro && item.venue.test(venue) &&
    (!item.only || item.only.test(title)) && (electronic || djSet || (!event.genres?.length && (hour >= 21 || hour < 4))));
  const festival = event.eventType === "festival";
  const shortShow = publishedEnd !== null && publishedEnd - start <= 2 * HOUR;
  const club = !festival && !seated && !liveFormat && !shortShow &&
    (guide || djSet || /\bnight\s*club\b/.test(venue) ||
      (electronic && (hour >= 21 || hour < 4)));
  const listedDoors = wallTime(event.date, event.doorsTime);
  const startEstimate = start + (doors ? 0.5 * HOUR : 0);
  const recommendation = festival
    ? { minutes: [0, 30], reason: "Opening-window fallback. Use the stage schedule if you’re going for a specific act." }
    : club
      ? guide || { minutes: [45, 90], reason: "For a dance night, this gives the floor time to fill. Check set times and your ticket’s entry cutoff." }
      : seated
        ? { minutes: doors ? [0, 15] : [-30, -15], reason: doors ? "Arrive near doors and check the performance time so you can be seated before it starts." : "Allow time for entry and finding your seat before the performance.",
            evidence: [{ name: "Chamber Orchestra of New York arrival guidance", url: "https://chamberorchestraofnewyork.org/faq/" }] }
        : { minutes: doors ? [0, 30] : [-15, 0], reason: doors ? "The first set time is unconfirmed. Arriving soon after doors is the safer bet." : "Arrive around showtime if you want to catch the opening act or first set." };
  const anchor = club || festival ? (listedDoors ?? start) : start;
  let [arrivalFrom, arrivalTo] = recommendation.minutes.map(minutes =>
    Math.max(listedDoors ?? -Infinity, anchor + minutes * 60000));
  if (club && publishedEnd !== null) {
    // Leave at least a half hour of the published event window.
    const latest = Math.max(anchor, publishedEnd - HOUR / 2);
    arrivalFrom = Math.min(arrivalFrom, latest);
    arrivalTo = Math.min(arrivalTo, latest);
  }
  const terrace = metro === "miami" && /^club space(?: miami| terrace)?$/.test(venue) &&
    (/terrace/i.test(event.venue?.room || "") || /terrace/i.test(venue));
  const usePublishedEnd = terrace && publishedEnd !== null;
  const duration = festival ? 7 : club ? (guide?.duration ?? 5) : 2;
  return {
    start: startEstimate, arrivalFrom, arrivalTo, reason: recommendation.reason,
    evidence: recommendation.evidence || [],
    end: usePublishedEnd ? publishedEnd : startEstimate + duration * HOUR, publishedEnd, duration, usePublishedEnd,
  };
}
