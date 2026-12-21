import { createHash, sign } from "node:crypto";
import { addDays, localToISO } from "../shared/core.js";
import { attendanceTiming, clockLabel } from "../shared/event-timing.js";
import * as store from "./storage.mjs";

function configuration(profile) {
  const { CONCERTS_FUN_PROFILE, CONCERTS_FUN_CALENDAR_ID,
    CONCERTS_GOOGLE_SERVICE_ACCOUNT } = process.env;
  if (profile !== CONCERTS_FUN_PROFILE || !CONCERTS_FUN_CALENDAR_ID ||
      !CONCERTS_GOOGLE_SERVICE_ACCOUNT) return null;
  return {
    calendarId: CONCERTS_FUN_CALENDAR_ID,
    serviceAccount: CONCERTS_GOOGLE_SERVICE_ACCOUNT,
  };
}

function tokenRequest(serviceAccount) {
  const { client_email, private_key } = JSON.parse(serviceAccount);
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const issuedAt = Math.floor(Date.now() / 1000);
  const payload = [
    encode({ alg: "RS256", typ: "JWT" }),
    encode({
      iss: client_email,
      aud: "https://oauth2.googleapis.com/token",
      scope: "https://www.googleapis.com/auth/calendar.events",
      iat: issuedAt,
      exp: issuedAt + 3600,
    }),
  ].join(".");
  const signature = sign("RSA-SHA256", Buffer.from(payload), private_key).toString("base64url");
  return new URLSearchParams({
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    assertion: payload + "." + signature,
  });
}

export function plannedCalendarEvents(profile) {
  const result = new Map();
  const fields = profile.fields || {};
  for (const [key, field] of Object.entries(fields)) {
    if (!key.startsWith("event/") || !key.endsWith("/planned") || field.value !== true) continue;
    const event = fields[key.slice(0, -7) + "snapshot"]?.value;
    if (!event?.title || !event.date) continue;

    const id = createHash("sha256").update(JSON.stringify([profile.username, key, field.rev])).digest("hex");
    const timing = attendanceTiming(event);
    const start = event.startAt || (event.time && localToISO(event.date, event.time, event.timezone));
    const end = event.endAt || (timing && localToISO(
      new Date(timing.end).toISOString().slice(0, 10),
      new Date(timing.end).toISOString().slice(11, 16),
      event.timezone,
    ));
    const timed = Number.isFinite(Date.parse(start));
    const validEnd = timed && Date.parse(end) > Date.parse(start);
    result.set(id, {
      summary: event.title,
      location: [event.venue?.name, event.venue?.address].filter(Boolean).join(", "),
      description: [
        event.timeKind === "doors" && "Listed start is doors.",
        timing && `Suggested arrival: ${clockLabel(timing.arrivalFrom)}–${clockLabel(timing.arrivalTo)} (venue local time). ${timing.reason}`,
        timed && !event.endAt && (validEnd ? "End time estimated." : "End time unannounced."),
        event.ticketUrl || event.sources?.[0]?.url,
      ].filter(Boolean).join("\n\n"),
      start: timed ? { dateTime: new Date(start).toISOString() } : { date: event.date },
      end: timed
        ? { dateTime: new Date(validEnd ? end : Date.parse(start) + 60000).toISOString() }
        : { date: addDays(event.endDate || event.date, 1) },
      endTimeUnspecified: timed && !validEnd,
      transparency: "transparent",
    });
  }
  return result;
}

const trackerAttribution = "⚙️ Added by Concert Tracker";

function attributedDescription(description) {
  if (description?.includes(trackerAttribution)) return description;
  return [description, trackerAttribution].filter(Boolean).join("\n\n");
}

export async function reconcileFunCalendar(profile) {
  const config = configuration(profile.username);
  if (!config) return null;
  try {
    const today = new Date().toISOString().slice(0, 10);
    const owner = "concerts-plan-" + profile.username;
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST", body: tokenRequest(config.serviceAccount), signal: AbortSignal.timeout(5000),
    });
    if (!tokenResponse.ok) throw new Error("Google authorization failed");
    const { access_token: token } = await tokenResponse.json();
    if (!token) throw new Error("Google authorization failed");

    const base = "https://www.googleapis.com/calendar/v3/calendars/" + encodeURIComponent(config.calendarId) + "/events";
    async function request(suffix, method = "GET", body, acceptable = []) {
      const response = await fetch(base + suffix, {
        method, body: body && JSON.stringify(body), signal: AbortSignal.timeout(5000),
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      });
      if (acceptable.includes(response.status) || response.status === 204) return null;
      if (!response.ok) throw new Error("Google Calendar request failed");
      return response.json();
    }

    for (let attempt = 0; attempt < 3; attempt++) {
      const current = await store.get("profile:" + profile.username);
      const desired = plannedCalendarEvents(current);
      const existing = new Map();
      let pageToken;
      do {
        const query = new URLSearchParams({ privateExtendedProperty: "concertPlanOwner=" + owner });
        if (pageToken) query.set("pageToken", pageToken);
        const page = await request("?" + query);
        for (const item of page.items || []) existing.set(item.id, item);
        pageToken = page.nextPageToken;
      } while (pageToken);

      for (const [id, event] of desired) {
        if ((event.end.date || event.end.dateTime.slice(0, 10)) < today && !existing.has(id)) continue;
        const digest = createHash("sha256").update(JSON.stringify(event)).digest("hex");
        const previous = existing.get(id);
        if (previous?.extendedProperties?.private?.concertPlanDigest === digest) {
          const description = attributedDescription(previous.description);
          if (description !== previous.description) {
            await request("/" + id, "PATCH", { description });
          }
          continue;
        }
        const body = { ...event, description: attributedDescription(event.description), extendedProperties: {
          private: { concertPlanOwner: owner, concertPlanDigest: digest },
        } };
        if (previous) await request("/" + id, "PATCH", body);
        else if (!(await request("", "POST", { id, ...body }, [409]))) {
          const collision = await request("/" + id);
          if (collision?.extendedProperties?.private?.concertPlanOwner !== owner)
            throw new Error("Calendar event ID conflict");
          await request("/" + id, "PATCH", body);
        }
      }
      if ((await store.get("profile:" + profile.username)).revision !== current.revision) continue;

      for (const id of existing.keys()) {
        if (!desired.has(id)) await request("/" + id, "DELETE", undefined, [404, 410]);
      }
      if ((await store.get("profile:" + profile.username)).revision === current.revision) return "synced";
    }
  } catch {
    // The notebook has already committed. A later profile poll retries Calendar reconciliation.
  }
  return "pending";
}
