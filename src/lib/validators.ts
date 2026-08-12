import { z } from "zod";

export const createMeetingSchema = z.object({
  title: z.string().min(3).max(200),
  organizationId: z.string().optional().nullable(),
  organizationType: z.string().optional().nullable(),
  picUserId: z.string().optional().nullable(),
  meetingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  durationMinutes: z.number().int().min(15).max(480),
  estimatedParticipants: z.number().int().min(1).max(10000).optional(),
  agenda: z.string().max(5000).optional(),
  meetingType: z.string().optional(),
  waitingRoom: z.boolean().optional(),
  recordingEnabled: z.boolean().optional(),
  notes: z.string().max(2000).optional(),
  recurrenceRule: z.string().optional().nullable(),
  timezone: z.string().optional(),
  idempotencyKey: z.string().optional(),
});

export const rescheduleSchema = z.object({
  meetingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  durationMinutes: z.number().int().min(15).max(480).optional(),
  reason: z.string().max(500).optional(),
});

export const cancelSchema = z.object({
  reason: z.string().min(3).max(500),
});

export const rejectSchema = z.object({
  reason: z.string().min(3).max(500),
});

export const resourceSchema = z.object({
  name: z.string().min(2),
  zoomUserId: z.string().min(1),
  zoomEmail: z.string().email(),
  capacity: z.number().int().min(1).default(100),
  licenseType: z.string().default("PRO"),
  status: z.enum(["ACTIVE", "MAINTENANCE", "DISABLED"]).default("ACTIVE"),
  priority: z.number().int().default(50),
  dailyLimit: z.number().int().optional().nullable(),
  monthlyLimit: z.number().int().optional().nullable(),
  features: z.array(z.string()).optional(),
  notes: z.string().optional().nullable(),
});
