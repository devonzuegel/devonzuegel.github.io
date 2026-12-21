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

export function plannedCalendarEvents(profile, { includeUnstarred = false } = {}) {
  const result = new Map();
  const fields = profile.fields || {};
  for (const [key, field] of Object.entries(fields)) {
    if (!key.startsWith("event/") || !key.endsWith("/planned") || (field.value !== true && !includeUnstarred)) continue;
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

const eventDigest = event => createHash("sha256").update(JSON.stringify(event)).digest("hex");

function editableState(event) {
  const date = value => value?.date || (value?.dateTime && new Date(value.dateTime).toISOString()) || "";
  return {
    summary: event.summary || "",
    description: (event.description || "").replace(trackerAttribution, "").trim(),
    location: event.location || "",
    start: date(event.start),
    end: event.endTimeUnspecified ? "" : date(event.end),
    transparency: event.transparency || "opaque",
    colorId: event.colorId || "",
    visibility: event.visibility || "default",
    recurrence: event.recurrence || [],
    reminders: event.reminders?.useDefault === false ? event.reminders.overrides || [] : null,
    attendees: (event.attendees || []).map(attendee => attendee.email).sort(),
    attachments: (event.attachments || []).map(attachment => attachment.fileUrl).sort(),
    conference: event.conferenceData?.conferenceId || "",
  };
}

function calendarEdits(event, original) {
  const metadata = event.extendedProperties?.private || {};
  if (metadata.concertPlanEdited === "true") return true;
  const baseline = metadata.concertPlanBaseline ||
    (original && eventDigest(editableState(original)));
  return !baseline || baseline !== eventDigest(editableState(event));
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
    async function request(suffix, method = "GET", body, acceptable = [], etag) {
      const response = await fetch(base + suffix, {
        method, body: body && JSON.stringify(body), signal: AbortSignal.timeout(5000),
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json", ...(etag && { "If-Match": etag }) },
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

      const originals = new Map([...plannedCalendarEvents(current, { includeUnstarred: true }).values()]
        .map(event => [eventDigest(event), event]));
      for (const [id, event] of desired) {
        if ((event.end.date || event.end.dateTime.slice(0, 10)) < today && !existing.has(id)) continue;
        const digest = eventDigest(event);
        const baseline = eventDigest(editableState(event));
        const previous = existing.get(id);
        const metadata = previous?.extendedProperties?.private || {};
        const edited = previous && calendarEdits(previous, originals.get(metadata.concertPlanDigest));
        const description = attributedDescription(edited ? previous.description : event.description);
        const privateProperties = {
          ...metadata,
          concertPlanOwner: owner,
          concertPlanDigest: digest,
          concertPlanBaseline: baseline,
          concertPlanEdited: edited ? "true" : "false",
        };
        const extendedProperties = { private: privateProperties };
        const body = { ...event, description, extendedProperties };

        if (previous) {
          if (metadata.concertPlanDigest === digest && metadata.concertPlanBaseline === baseline &&
              metadata.concertPlanEdited === privateProperties.concertPlanEdited &&
              previous.description === description) continue;
          const patch = edited || metadata.concertPlanDigest === digest
            ? { description, extendedProperties }
            : body;
          await request("/" + id, "PATCH", patch, [], previous.etag);
        } else {
          // A concurrent reconciliation may already have inserted the event.
          await request("", "POST", { id, ...body }, [409]);
        }
      }
      if ((await store.get("profile:" + profile.username)).revision !== current.revision) continue;

      for (const [id, item] of existing) {
        if (desired.has(id)) continue;
        const metadata = item.extendedProperties?.private || {};
        if (calendarEdits(item, originals.get(metadata.concertPlanDigest))) {
          await request("/" + id, "PATCH", {
            extendedProperties: { private: {
              ...metadata, concertPlanOwner: null, concertPlanDigest: null,
              concertPlanBaseline: null, concertPlanEdited: null,
            } },
          }, [404, 410], item.etag);
        } else {
          await request("/" + id, "DELETE", undefined, [404, 410], item.etag);
        }
      }
      if ((await store.get("profile:" + profile.username)).revision === current.revision) return "synced";
    }
  } catch {
    // The notebook has already committed. A later profile poll retries Calendar reconciliation.
  }
  return "pending";
}
