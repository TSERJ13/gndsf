// Creates the "GNDSF Congress · Dancesport Masterclass" (22–24 Jan 2027) as an
// UNPUBLISHED draft with the four lecturers from the poster. Sessions are
// added by the federation in /portal/seminars once the schedule is final.
// Safe to re-run (skips if the slug exists).
//   npx tsx scripts/seed-gndsf-congress-2027.ts
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL || process.env.DIRECT_URL }),
});

async function main() {
  const slug = "gndsf-congress-2027";
  if (await prisma.seminar.findUnique({ where: { slug } })) return console.log("already exists");
  const s = await prisma.seminar.create({
    data: {
      slug,
      title: "სსცეფ-ის კონგრესი · Dancesport Masterclass",
      titleEn: "GNDSF Congress · Dancesport Masterclass",
      description:
        "ჯგუფური და ინდივიდუალური მასტერკლასები ევროპულ და ლათინოამერიკულ ცეკვებში, მსაჯთა სემინარები და საკვალიფიკაციო გამოცდები.",
      city: "თბილისი",
      startDate: new Date("2027-01-22T00:00:00+04:00"),
      endDate: new Date("2027-01-24T23:59:00+04:00"),
      contactPhone: "+995 593 450 097 | +995 514 466 444",
      isPublished: false,
      coaches: {
        create: [
          { name: "ლუიჯი ბოდინი", nameEn: "Luigi Bodini", country: "Italy", sortOrder: 0 },
          { name: "მარიუს-ანდრეი ბალანი", nameEn: "Marius-Andrei Balan", country: "Germany", sortOrder: 1 },
          { name: "მალტე ბრინჩ როდე", nameEn: "Malthe Brinch Rohde", country: "Denmark", sortOrder: 2 },
          { name: "სანდრა სორენსენი", nameEn: "Sandra Sorensen", country: "Denmark", sortOrder: 3 },
        ],
      },
    },
  });
  console.log("created draft seminar", s.id);
}
main().finally(() => prisma.$disconnect());
