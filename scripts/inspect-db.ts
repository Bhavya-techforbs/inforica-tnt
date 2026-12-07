import db from "@/lib/db";
const prisma = (db as any).default || db;

async function run() {
  const projCols = await prisma.$queryRawUnsafe("DESCRIBE Project");
  console.log("Project columns:", projCols);
}

run().finally(() => process.exit(0));
