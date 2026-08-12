import { prisma } from "@/lib/db";
import crypto from "crypto";

export type ZoomMeetingInput = {
  topic: string;
  startTime: Date;
  duration: number;
  timezone?: string;
  agenda?: string;
  password?: string;
  waitingRoom?: boolean;
  hostUserId: string;
};

export type ZoomMeetingResult = {
  id: string;
  uuid: string;
  host_id: string;
  host_email?: string;
  topic: string;
  start_time: string;
  duration: number;
  timezone: string;
  join_url: string;
  start_url: string;
  password: string;
  status: string;
};

export interface MeetingProvider {
  createMeeting(input: ZoomMeetingInput): Promise<ZoomMeetingResult>;
  updateMeeting(
    meetingId: string,
    input: Partial<ZoomMeetingInput> & { hostUserId: string }
  ): Promise<ZoomMeetingResult | void>;
  deleteMeeting(meetingId: string, hostUserId: string): Promise<void>;
  getMeeting(meetingId: string): Promise<ZoomMeetingResult | null>;
  verifyWebhook(payload: string, signature: string, timestamp: string): boolean;
}

let cachedToken: { token: string; expiresAt: number } | null = null;

async function logIntegration(data: {
  endpoint: string;
  method: string;
  meetingId?: string;
  responseCode?: number;
  durationMs?: number;
  status: string;
  errorMessage?: string;
}) {
  await prisma.integrationLog.create({ data });
}

function isMockMode(): boolean {
  if (process.env.ZOOM_MOCK_MODE === "true") return true;
  return !(
    process.env.ZOOM_ACCOUNT_ID &&
    process.env.ZOOM_CLIENT_ID &&
    process.env.ZOOM_CLIENT_SECRET
  );
}

async function getAccessToken(): Promise<string> {
  if (isMockMode()) return "mock-token";

  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.token;
  }

  const accountId = process.env.ZOOM_ACCOUNT_ID!;
  const clientId = process.env.ZOOM_CLIENT_ID!;
  const clientSecret = process.env.ZOOM_CLIENT_SECRET!;
  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");

  const started = Date.now();
  const res = await fetch(
    `https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${accountId}`,
    {
      method: "POST",
      headers: { Authorization: `Basic ${basic}` },
    }
  );

  const durationMs = Date.now() - started;
  if (!res.ok) {
    const text = await res.text();
    await logIntegration({
      endpoint: "/oauth/token",
      method: "POST",
      responseCode: res.status,
      durationMs,
      status: "ERROR",
      errorMessage: text.slice(0, 500),
    });
    throw new Error(`Zoom OAuth failed: ${res.status}`);
  }

  const data = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + data.expires_in * 1000,
  };

  await logIntegration({
    endpoint: "/oauth/token",
    method: "POST",
    responseCode: 200,
    durationMs,
    status: "SUCCESS",
  });

  return cachedToken.token;
}

function mockMeeting(input: ZoomMeetingInput): ZoomMeetingResult {
  const id = String(Math.floor(10000000000 + Math.random() * 89999999999));
  const password = input.password ?? String(Math.floor(100000 + Math.random() * 900000));
  const timezone = input.timezone ?? "Asia/Jakarta";
  return {
    id,
    uuid: crypto.randomUUID(),
    host_id: input.hostUserId,
    host_email: `${input.hostUserId}@zoom.mock`,
    topic: input.topic,
    start_time: input.startTime.toISOString(),
    duration: input.duration,
    timezone,
    join_url: `https://zoom.us/j/${id}?pwd=${password}`,
    start_url: `https://zoom.us/s/${id}?zak=mock-start-token-${id}`,
    password,
    status: "waiting",
  };
}

export class ZoomMeetingProvider implements MeetingProvider {
  async createMeeting(input: ZoomMeetingInput): Promise<ZoomMeetingResult> {
    if (isMockMode()) {
      const result = mockMeeting(input);
      await logIntegration({
        endpoint: `/users/${input.hostUserId}/meetings`,
        method: "POST",
        responseCode: 201,
        durationMs: 5,
        status: "SUCCESS",
      });
      return result;
    }

    const token = await getAccessToken();
    const timezone = input.timezone ?? "Asia/Jakarta";
    const body = {
      topic: input.topic,
      type: 2,
      start_time: formatZoomStartTime(input.startTime, timezone),
      duration: input.duration,
      timezone,
      agenda: input.agenda ?? "",
      password: input.password,
      settings: {
        waiting_room: input.waitingRoom ?? true,
        join_before_host: false,
        mute_upon_entry: true,
      },
    };

    const started = Date.now();
    const res = await fetch(
      `https://api.zoom.us/v2/users/${encodeURIComponent(input.hostUserId)}/meetings`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      }
    );
    const durationMs = Date.now() - started;
    const text = await res.text();

    if (!res.ok) {
      await logIntegration({
        endpoint: `/users/${input.hostUserId}/meetings`,
        method: "POST",
        responseCode: res.status,
        durationMs,
        status: "ERROR",
        errorMessage: text.slice(0, 500),
      });
      throw new Error(`Zoom createMeeting failed: ${res.status}`);
    }

    await logIntegration({
      endpoint: `/users/${input.hostUserId}/meetings`,
      method: "POST",
      responseCode: res.status,
      durationMs,
      status: "SUCCESS",
    });

    return JSON.parse(text) as ZoomMeetingResult;
  }

  async updateMeeting(
    meetingId: string,
    input: Partial<ZoomMeetingInput> & { hostUserId: string }
  ): Promise<void> {
    if (isMockMode()) {
      await logIntegration({
        endpoint: `/meetings/${meetingId}`,
        method: "PATCH",
        meetingId,
        responseCode: 204,
        durationMs: 3,
        status: "SUCCESS",
      });
      return;
    }

    const token = await getAccessToken();
    const body: Record<string, unknown> = {};
    if (input.topic) body.topic = input.topic;
    if (input.startTime) {
      body.start_time = formatZoomStartTime(
        input.startTime,
        input.timezone ?? "Asia/Jakarta"
      );
    }
    if (input.duration) body.duration = input.duration;
    if (input.timezone) body.timezone = input.timezone;
    if (input.agenda !== undefined) body.agenda = input.agenda;

    const started = Date.now();
    const res = await fetch(`https://api.zoom.us/v2/meetings/${meetingId}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    const durationMs = Date.now() - started;

    if (!res.ok) {
      const text = await res.text();
      await logIntegration({
        endpoint: `/meetings/${meetingId}`,
        method: "PATCH",
        meetingId,
        responseCode: res.status,
        durationMs,
        status: "ERROR",
        errorMessage: text.slice(0, 500),
      });
      throw new Error(`Zoom updateMeeting failed: ${res.status}`);
    }

    await logIntegration({
      endpoint: `/meetings/${meetingId}`,
      method: "PATCH",
      meetingId,
      responseCode: res.status,
      durationMs,
      status: "SUCCESS",
    });
  }

  async deleteMeeting(meetingId: string): Promise<void> {
    if (isMockMode()) {
      await logIntegration({
        endpoint: `/meetings/${meetingId}`,
        method: "DELETE",
        meetingId,
        responseCode: 204,
        durationMs: 2,
        status: "SUCCESS",
      });
      return;
    }

    const token = await getAccessToken();
    const started = Date.now();
    const res = await fetch(`https://api.zoom.us/v2/meetings/${meetingId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    const durationMs = Date.now() - started;

    if (!res.ok && res.status !== 404) {
      const text = await res.text();
      await logIntegration({
        endpoint: `/meetings/${meetingId}`,
        method: "DELETE",
        meetingId,
        responseCode: res.status,
        durationMs,
        status: "ERROR",
        errorMessage: text.slice(0, 500),
      });
      throw new Error(`Zoom deleteMeeting failed: ${res.status}`);
    }

    await logIntegration({
      endpoint: `/meetings/${meetingId}`,
      method: "DELETE",
      meetingId,
      responseCode: res.status,
      durationMs,
      status: "SUCCESS",
    });
  }

  async getMeeting(meetingId: string): Promise<ZoomMeetingResult | null> {
    if (isMockMode()) return null;

    const token = await getAccessToken();
    const res = await fetch(`https://api.zoom.us/v2/meetings/${meetingId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    return (await res.json()) as ZoomMeetingResult;
  }

  verifyWebhook(payload: string, signature: string, timestamp: string): boolean {
    const secret = process.env.ZOOM_WEBHOOK_SECRET_TOKEN;
    if (!secret) {
      // In mock/dev allow if no secret configured
      return process.env.ZOOM_MOCK_MODE === "true" || !process.env.ZOOM_CLIENT_ID;
    }

    const message = `v0:${timestamp}:${payload}`;
    const hash = crypto.createHmac("sha256", secret).update(message).digest("hex");
    const expected = `v0=${hash}`;
    try {
      return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
    } catch {
      return false;
    }
  }
}

function formatZoomStartTime(date: Date, _timezone: string): string {
  // Zoom expects local time without Z when timezone is provided: yyyy-MM-ddTHH:mm:ss
  // We store UTC in DB; convert display via timezone at API boundary.
  // For Server-to-Server with explicit timezone, send ISO in that zone.
  // Simplified: use UTC ISO and rely on timezone field.
  return date.toISOString().replace(/\.\d{3}Z$/, "Z");
}

export const zoomService = new ZoomMeetingProvider();
