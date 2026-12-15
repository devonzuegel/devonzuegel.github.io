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

// Planning estimates are independent of the advertised end. They describe
// typical attendance, not a last-entry deadline or a promised set time.
export function attendanceTiming(event) {
  const {start, end: publishedEnd, doors} = eventTiming(event);
  if (start === null) return null;

  const hour = new Date(start).getUTCHours();
  const electronic = event.genres?.some(genre => /electronic|house|techno|trance|dance|drum and bass/i.test(genre));
  const club = /\bnight\s*club\b/i.test(event.venue?.name || "") ||
    (electronic && (hour >= 21 || hour < 4));
  const festival = event.eventType === "festival";
  const startEstimate = start + (doors ? 0.5 * HOUR : 0);
  const publishedDoors = wallTime(event.date, event.doorsTime);
  const arrival = festival || club
    ? (doors ? start : startEstimate) + (festival ? 1 : 1.5) * HOUR
    : Math.max(publishedDoors ?? -Infinity, doors ? start + 0.25 * HOUR : start - 0.25 * HOUR);
  const duration = festival ? 7 : club ? 5 : 2;
  return {start: startEstimate, arrival, end: startEstimate + duration * HOUR, publishedEnd, duration};
}
