import { prisma } from "@/lib/db";
import { MEETING_STATUS } from "@/lib/constants";

export type ApprovalDecision = {
  requiresApproval: boolean;
  reason?: string;
};

type MeetingForPolicy = {
  durationMinutes: number;
  estimatedParticipants: number;
  meetingType: string;
  recurrenceRule?: string | null;
};

/**
 * Configurable approval engine.
 * Rules are loaded from MeetingPolicy; defaults applied if none configured.
 */
export async function evaluateApproval(meeting: MeetingForPolicy): Promise<ApprovalDecision> {
  const policies = await prisma.meetingPolicy.findMany({
    where: { isActive: true },
    orderBy: { priority: "asc" },
  });

  if (policies.length === 0) {
    return evaluateDefaultRules(meeting);
  }

  for (const policy of policies) {
    try {
      const rules = JSON.parse(policy.rules) as Record<string, unknown>;
      const decision = matchRules(meeting, rules);
      if (decision) return decision;
    } catch {
      // skip invalid policy JSON
    }
  }

  return evaluateDefaultRules(meeting);
}

function evaluateDefaultRules(meeting: MeetingForPolicy): ApprovalDecision {
  if (meeting.meetingType === "Webinar") {
    return { requiresApproval: true, reason: "Webinar memerlukan approval admin" };
  }
  if (meeting.durationMinutes > 120) {
    return { requiresApproval: true, reason: "Durasi > 2 jam memerlukan approval" };
  }
  if (meeting.estimatedParticipants > 500) {
    return { requiresApproval: true, reason: "Peserta > 500 memerlukan approval" };
  }
  if (meeting.recurrenceRule) {
    return { requiresApproval: true, reason: "Recurring meeting memerlukan approval" };
  }
  return { requiresApproval: false };
}

function matchRules(
  meeting: MeetingForPolicy,
  rules: Record<string, unknown>
): ApprovalDecision | null {
  const requireApproval = rules.requireApproval === true;
  const when = (rules.when as Record<string, unknown>) ?? {};

  let matched = true;

  if (typeof when.maxDurationMinutes === "number") {
    matched = matched && meeting.durationMinutes > when.maxDurationMinutes;
  }
  if (typeof when.maxParticipants === "number") {
    matched = matched && meeting.estimatedParticipants > when.maxParticipants;
  }
  if (Array.isArray(when.meetingTypes)) {
    matched = matched && when.meetingTypes.includes(meeting.meetingType);
  }
  if (when.recurring === true) {
    matched = matched && Boolean(meeting.recurrenceRule);
  }

  if (!matched) return null;

  return {
    requiresApproval: requireApproval,
    reason: typeof rules.reason === "string" ? rules.reason : policyReason(when),
  };
}

function policyReason(when: Record<string, unknown>): string {
  return `Policy match: ${JSON.stringify(when)}`;
}

export function nextStatusAfterApproval(requiresApproval: boolean): string {
  return requiresApproval ? MEETING_STATUS.PENDING : MEETING_STATUS.APPROVED;
}
