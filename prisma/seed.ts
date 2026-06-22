import { PrismaClient, UserRole } from "@prisma/client";
import { seedDefaultRebuttals } from "../src/lib/rebuttal";
import { seedCrmDemoLeads } from "../src/lib/crm/seed-demo-leads";
import { seedHermesAuthorizationForOwner } from "../src/lib/hermes/authorization";

const prisma = new PrismaClient();

/** v1 default sponsor — all business sign-ups attribute here unless rep QR overrides. */
export const DEFAULT_SPONSOR_SLUG = "benjamin-smokovich";

async function upsertRep(input: {
  email: string;
  name: string;
  slug: string;
  displayName: string;
  role?: UserRole;
  sponsorId?: string;
  story?: string;
}) {
  return prisma.user.upsert({
    where: { email: input.email },
    update: {
      name: input.name,
      sponsorId: input.sponsorId,
      profile: {
        update: {
          slug: input.slug,
          displayName: input.displayName,
          story: input.story,
        },
      },
    },
    create: {
      email: input.email,
      name: input.name,
      role: input.role ?? UserRole.REP,
      sponsorId: input.sponsorId,
      profile: {
        create: {
          slug: input.slug,
          displayName: input.displayName,
          story: input.story,
        },
      },
    },
    include: { profile: true },
  });
}

async function main() {
  const benjamin = await upsertRep({
    email: "benjamin@rankhackers.io",
    name: "Benjamin Smokovich",
    slug: DEFAULT_SPONSOR_SLUG,
    displayName: "Benjamin Smokovich",
    role: UserRole.OWNER,
    story: "Default sponsor for Rankhackers.io v1 attribution.",
  });

  const sofia = await upsertRep({
    email: "sofia@rankhackers.io",
    name: "Sofia R.",
    slug: "sofia-r",
    displayName: "Sofia R.",
    sponsorId: benjamin.id,
  });

  await upsertRep({
    email: "diego@rankhackers.io",
    name: "Diego M.",
    slug: "diego-m",
    displayName: "Diego M.",
    sponsorId: benjamin.id,
  });

  await upsertRep({
    email: "marcus@rankhackers.io",
    name: "Marcus L.",
    slug: "marcus-l",
    displayName: "Marcus L.",
    sponsorId: sofia.id,
  });

  await upsertRep({
    email: "aisha@rankhackers.io",
    name: "Aisha K.",
    slug: "aisha-k",
    displayName: "Aisha K.",
    sponsorId: sofia.id,
  });

  await prisma.integrationConnection.upsert({
    where: { provider: "nas" },
    update: {},
    create: {
      provider: "nas",
      status: "not_connected",
    },
  });

  const rebuttalCount = await seedDefaultRebuttals();
  const dashboardSeed = await seedDashboardDemoData({
    benjaminUserId: benjamin.id,
    benjaminProfileId: benjamin.profile!.id,
    sofiaUserId: sofia.id,
    sofiaProfileId: sofia.profile!.id,
  });

  const crmDemoCount = await seedCrmDemoLeads({
    repProfileId: benjamin.profile!.id,
    sponsorUserId: benjamin.id,
  });

  await seedHermesAuthorizationForOwner(benjamin.id);

  console.log(`Seed complete. Default sponsor: ${benjamin.name} (${DEFAULT_SPONSOR_SLUG})`);
  console.log(`Seeded ${rebuttalCount} rebuttal(s).`);
  console.log(`Dashboard demo: ${dashboardSeed.conversions} conversion(s), ${dashboardSeed.sessions} session(s).`);
  console.log(`CRM demo: ${crmDemoCount} lead profile(s) with funnel transcripts.`);
}

async function seedDashboardDemoData(input: {
  benjaminUserId: string;
  benjaminProfileId: string;
  sofiaUserId: string;
  sofiaProfileId: string;
}) {
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

  const existing = await prisma.conversion.count();
  if (existing > 0) {
    const sessions = await prisma.funnelSession.count();
    return { conversions: existing, sessions };
  }

  await prisma.conversion.createMany({
    data: [
      { type: "signup", sponsorId: input.benjaminUserId, volume: 1200, amount: 1200, createdAt: monthStart },
      { type: "signup", sponsorId: input.benjaminUserId, volume: 800, amount: 800, createdAt: monthStart },
      { type: "purchase", sponsorId: input.benjaminUserId, volume: 4200, amount: 4200, createdAt: monthStart },
      { type: "signup", sponsorId: input.sofiaUserId, volume: 500, amount: 500, createdAt: monthStart },
      { type: "signup", sponsorId: input.sofiaUserId, volume: 500, amount: 500, createdAt: monthStart },
      { type: "purchase", sponsorId: input.sofiaUserId, volume: 11400, amount: 11400, createdAt: monthStart },
      { type: "lead", sponsorId: input.sofiaUserId, createdAt: monthStart },
      { type: "nurture", sponsorId: input.benjaminUserId, createdAt: monthStart },
    ],
  });

  const benjaminSession = await prisma.funnelSession.create({
    data: {
      repProfileId: input.benjaminProfileId,
      status: "nurture",
      intent: "product",
      messages: {
        create: [
          { role: "assistant", content: "Hey there — curious about the product?" },
          { role: "user", content: "Tell me about Perga health benefits" },
        ],
      },
    },
  });

  await prisma.funnelSession.create({
    data: {
      repProfileId: input.sofiaProfileId,
      status: "active",
      intent: "business",
      messages: {
        create: [{ role: "assistant", content: "Happy to explain the business side." }],
      },
    },
  });

  return {
    conversions: 8,
    sessions: 2,
    sampleSessionId: benjaminSession.id,
  };
}

if (require.main === module) {
  main()
    .catch((error) => {
      console.error(error);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
