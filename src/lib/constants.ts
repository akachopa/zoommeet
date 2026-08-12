export const ROLES = {
  SUPER_ADMIN: "SUPER_ADMIN",
  ADMIN_MEETING: "ADMIN_MEETING",
  PELAYAN_PUSAT: "PELAYAN_PUSAT",
  PELAYAN_WILAYAH: "PELAYAN_WILAYAH",
  PELAYAN_DAERAH: "PELAYAN_DAERAH",
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

export const MEETING_STATUS = {
  DRAFT: "DRAFT",
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  SCHEDULED: "SCHEDULED",
  STARTED: "STARTED",
  ENDED: "ENDED",
  CANCELLED: "CANCELLED",
  REJECTED: "REJECTED",
  FAILED: "FAILED",
} as const;

export type MeetingStatus = (typeof MEETING_STATUS)[keyof typeof MEETING_STATUS];

export const RESOURCE_STATUS = {
  ACTIVE: "ACTIVE",
  MAINTENANCE: "MAINTENANCE",
  DISABLED: "DISABLED",
} as const;

export const MEETING_TYPES = [
  "Internal",
  "Koordinasi",
  "Pelatihan",
  "Webinar",
  "Sharing",
  "Rapat",
  "Lainnya",
] as const;

export const ORG_TYPES = [
  "pusat",
  "direktorat",
  "wilayah",
  "daerah",
  "program",
  "lainnya",
] as const;

export const ADMIN_ROLES: Role[] = [ROLES.SUPER_ADMIN, ROLES.ADMIN_MEETING];

export function isAdmin(role: string): boolean {
  return ADMIN_ROLES.includes(role as Role);
}

export function canStartMeeting(role: string, isPic: boolean, isCreator: boolean): boolean {
  return isAdmin(role) || isPic || isCreator;
}

export function canApprove(role: string): boolean {
  return isAdmin(role);
}

export function canManageResources(role: string): boolean {
  return role === ROLES.SUPER_ADMIN || role === ROLES.ADMIN_MEETING;
}
