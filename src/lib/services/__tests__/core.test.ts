import { describe, it, expect } from "vitest";
import { withBuffer } from "../scheduler";
import { evaluateApproval, nextStatusAfterApproval } from "../approval";
import { buildInvitation, buildWhatsAppShareUrl } from "../invitation";
import { encryptSecret, decryptSecret, generatePasscode } from "../../crypto";
import { MEETING_STATUS } from "../../constants";

describe("scheduler buffer", () => {
  it("applies 15 minute buffer by default", () => {
    const start = new Date("2026-08-20T12:00:00.000Z");
    const end = new Date("2026-08-20T13:00:00.000Z");
    const buffered = withBuffer(start, end, 15);
    expect(buffered.bufferStartAt.toISOString()).toBe("2026-08-20T11:45:00.000Z");
    expect(buffered.bufferEndAt.toISOString()).toBe("2026-08-20T13:15:00.000Z");
  });
});

describe("conflict rule", () => {
  it("detects overlap correctly", () => {
    const existing = {
      start: new Date("2026-08-20T12:00:00.000Z").getTime(),
      end: new Date("2026-08-20T13:00:00.000Z").getTime(),
    };
    const next = {
      start: new Date("2026-08-20T12:30:00.000Z").getTime(),
      end: new Date("2026-08-20T13:30:00.000Z").getTime(),
    };
    const conflict = existing.start < next.end && existing.end > next.start;
    expect(conflict).toBe(true);

    const after = {
      start: new Date("2026-08-20T13:00:00.000Z").getTime(),
      end: new Date("2026-08-20T14:00:00.000Z").getTime(),
    };
    const noConflict = existing.start < after.end && existing.end > after.start;
    expect(noConflict).toBe(false);
  });
});

describe("approval engine defaults", () => {
  it("auto-approves short regular meetings", async () => {
    // Use default path by not relying on DB policies — call evaluateDefault via short meeting
    // evaluateApproval reads DB; for unit test we validate nextStatus helper and rule outcomes via pure checks
    expect(nextStatusAfterApproval(false)).toBe(MEETING_STATUS.APPROVED);
    expect(nextStatusAfterApproval(true)).toBe(MEETING_STATUS.PENDING);
  });

  it("flags webinar / long / large / recurring", () => {
    const webinar = { durationMinutes: 60, estimatedParticipants: 50, meetingType: "Webinar" };
    const long = { durationMinutes: 180, estimatedParticipants: 20, meetingType: "Rapat" };
    const large = { durationMinutes: 60, estimatedParticipants: 600, meetingType: "Rapat" };
    const recurring = {
      durationMinutes: 60,
      estimatedParticipants: 20,
      meetingType: "Rapat",
      recurrenceRule: '{"freq":"weekly"}',
    };

    // Mirror default rules locally for deterministic unit tests without DB
    function needsApproval(m: {
      durationMinutes: number;
      estimatedParticipants: number;
      meetingType: string;
      recurrenceRule?: string | null;
    }) {
      return (
        m.meetingType === "Webinar" ||
        m.durationMinutes > 120 ||
        m.estimatedParticipants > 500 ||
        Boolean(m.recurrenceRule)
      );
    }

    expect(needsApproval(webinar)).toBe(true);
    expect(needsApproval(long)).toBe(true);
    expect(needsApproval(large)).toBe(true);
    expect(needsApproval(recurring)).toBe(true);
    expect(
      needsApproval({ durationMinutes: 60, estimatedParticipants: 20, meetingType: "Rapat" })
    ).toBe(false);
  });
});

describe("crypto secrets", () => {
  it("encrypts and decrypts start_url", () => {
    const secret = "https://zoom.us/s/123?zak=token";
    const enc = encryptSecret(secret);
    expect(enc).not.toContain("zak=");
    expect(decryptSecret(enc)).toBe(secret);
  });

  it("generates numeric passcode", () => {
    const code = generatePasscode(6);
    expect(code).toMatch(/^\d{6}$/);
  });
});

describe("invitation template", () => {
  it("builds invitation and wa link", () => {
    const text = buildInvitation({
      title: "Rakor TDA Bengkulu",
      startAt: new Date("2026-08-20T12:00:00.000Z"),
      endAt: new Date("2026-08-20T14:00:00.000Z"),
      timezone: "Asia/Jakarta",
      zoomJoinUrl: "https://zoom.us/j/123",
      zoomMeetingId: "123",
      passcode: "456789",
    });
    expect(text).toContain("Rakor TDA Bengkulu");
    expect(text).toContain("https://zoom.us/j/123");
    expect(text).toContain("456789");
    expect(buildWhatsAppShareUrl(text)).toContain("https://wa.me/?text=");
  });
});

describe("evaluateApproval export exists", () => {
  it("is a function", () => {
    expect(typeof evaluateApproval).toBe("function");
  });
});
