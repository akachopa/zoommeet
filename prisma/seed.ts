import "dotenv/config";
import fs from "fs";
import path from "path";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

function resolveDbPath() {
  const url = process.env.DATABASE_URL ?? "file:./dev.db";
  const relative = url.replace(/^file:/, "");
  const candidates = [
    path.resolve(process.cwd(), relative),
    path.resolve(process.cwd(), "prisma", relative.replace(/^\.\//, "")),
  ];
  return candidates.find((c) => fs.existsSync(c)) ?? candidates[0]!;
}

const adapter = new PrismaBetterSqlite3({ url: resolveDbPath() });
const prisma = new PrismaClient({ adapter });

async function main() {
  await prisma.auditLog.deleteMany();
  await prisma.integrationLog.deleteMany();
  await prisma.zoomWebhookEvent.deleteMany();
  await prisma.meetingReminder.deleteMany();
  await prisma.meetingNotification.deleteMany();
  await prisma.meetingApproval.deleteMany();
  await prisma.meetingResourceAllocation.deleteMany();
  await prisma.meetingParticipant.deleteMany();
  await prisma.meetingRecording.deleteMany();
  await prisma.meeting.deleteMany();
  await prisma.meetingQuota.deleteMany();
  await prisma.meetingPolicy.deleteMany();
  await prisma.meetingResource.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organization.deleteMany();
  await prisma.invitationTemplate.deleteMany();
  await prisma.appSetting.deleteMany();

  const pusat = await prisma.organization.create({
    data: {
      name: "TDA Pusat",
      code: "TDA-PUSAT",
      type: "pusat",
    },
  });

  const wilayah = await prisma.organization.create({
    data: {
      name: "TDA Wilayah Sumatera 1",
      code: "TDA-SUM1",
      type: "wilayah",
      parentId: pusat.id,
      regionCode: "SUM1",
    },
  });

  const bengkulu = await prisma.organization.create({
    data: {
      name: "TDA Bengkulu",
      code: "TDA-BKL",
      type: "daerah",
      parentId: wilayah.id,
      regionCode: "SUM1",
    },
  });

  const direktorat = await prisma.organization.create({
    data: {
      name: "Direktorat Platform & Data",
      code: "TDA-DIR-PD",
      type: "direktorat",
      parentId: pusat.id,
    },
  });

  const admin = await prisma.user.create({
    data: {
      email: "admin@tangandiatas.com",
      name: "Admin Meeting TDA",
      role: "SUPER_ADMIN",
      organizationId: pusat.id,
      phone: "081234567890",
    },
  });

  const pelayanPusat = await prisma.user.create({
    data: {
      email: "pusat@tangandiatas.com",
      name: "Pelayan Pusat",
      role: "PELAYAN_PUSAT",
      organizationId: pusat.id,
    },
  });

  const pelayanWilayah = await prisma.user.create({
    data: {
      email: "sumatera1@tangandiatas.com",
      name: "Pelayan Sumatera 1",
      role: "PELAYAN_WILAYAH",
      organizationId: wilayah.id,
    },
  });

  const robbi = await prisma.user.create({
    data: {
      email: "robbi@tangandiatas.com",
      name: "Robbi",
      role: "PELAYAN_DAERAH",
      organizationId: bengkulu.id,
      phone: "081111111111",
    },
  });

  const resources = await Promise.all(
    [1, 2, 3, 4, 5].map((n) =>
      prisma.meetingResource.create({
        data: {
          name: `Zoom TDA ${String(n).padStart(2, "0")}`,
          zoomUserId: `zoom-tda-0${n}`,
          zoomEmail: `zoom0${n}@tangandiatas.com`,
          capacity: n === 5 ? 500 : 100,
          licenseType: n === 5 ? "WEBINAR" : "PRO",
          status: "ACTIVE",
          priority: 100 - n * 5,
          dailyLimit: 8,
          monthlyLimit: 120,
          features: JSON.stringify(
            n === 5 ? ["waiting_room", "recording", "webinar"] : ["waiting_room", "recording"]
          ),
        },
      })
    )
  );

  await prisma.meetingPolicy.createMany({
    data: [
      {
        name: "Webinar Approval",
        description: "Semua webinar perlu approval",
        priority: 10,
        rules: JSON.stringify({
          requireApproval: true,
          when: { meetingTypes: ["Webinar"] },
          reason: "Webinar memerlukan approval admin",
        }),
      },
      {
        name: "Long Meeting Approval",
        description: "Meeting > 2 jam",
        priority: 20,
        rules: JSON.stringify({
          requireApproval: true,
          when: { maxDurationMinutes: 120 },
          reason: "Durasi > 2 jam memerlukan approval",
        }),
      },
      {
        name: "Large Audience Approval",
        description: "Peserta > 500",
        priority: 30,
        rules: JSON.stringify({
          requireApproval: true,
          when: { maxParticipants: 500 },
          reason: "Peserta > 500 memerlukan approval",
        }),
      },
    ],
  });

  await prisma.meetingQuota.create({
    data: {
      organizationId: bengkulu.id,
      period: "MONTHLY",
      maxMeetings: 20,
      maxHours: 40,
      maxDurationMinutes: 180,
      year: new Date().getFullYear(),
      month: new Date().getMonth() + 1,
    },
  });

  await prisma.invitationTemplate.create({
    data: {
      name: "Default TDA",
      isDefault: true,
      template: `{{title}}

{{date}}
{{time}} WIB

Zoom Meeting:
{{join_url}}

Meeting ID:
{{meeting_id}}

Passcode:
{{passcode}}

Diselenggarakan oleh: {{organization}}
PIC: {{pic}}`,
    },
  });

  await prisma.appSetting.createMany({
    data: [
      { key: "buffer_minutes", value: "15" },
      { key: "default_timezone", value: "Asia/Jakarta" },
      { key: "reminder_offsets", value: JSON.stringify(["24h", "1h", "10m"]) },
    ],
  });

  console.log("Seed complete:");
  console.log({
    users: {
      admin: admin.email,
      pusat: pelayanPusat.email,
      wilayah: pelayanWilayah.email,
      daerah: robbi.email,
    },
    orgs: [pusat.name, wilayah.name, bengkulu.name, direktorat.name],
    resources: resources.map((r) => r.name),
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
