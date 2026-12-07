import { PrismaClient } from "../generated/prisma";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

type ExtendedPrismaClient = PrismaClient & {
  query: (text: string, params?: any[]) => Promise<{ rows: any[] }>;
};

const globalForPrisma = globalThis as unknown as {
  prisma?: ExtendedPrismaClient;
};

function normaliseDatabaseUrl(value?: string) {
  if (!value || value.trim() === "") {
    throw new Error("DATABASE_URL is missing or empty.");
  }

  let rawUrl = value.trim().split(/\s+/)[0].replace(/^"|"$/g, "");

  if (rawUrl.startsWith("DATABASE_URL=")) {
    rawUrl = rawUrl.substring("DATABASE_URL=".length).replace(/^"|"$/g, "");
  }

  rawUrl = rawUrl.replace(/\\%/g, "%");

  return rawUrl;
}

function createPrismaClient(): ExtendedPrismaClient {
  const databaseUrl = normaliseDatabaseUrl(process.env.DATABASE_URL);
  const parsedUrl = new URL(databaseUrl);

  let host = parsedUrl.hostname;

  if (host === "localhost") {
    host = "127.0.0.1";
  }

  const user = decodeURIComponent(parsedUrl.username);
  const password = decodeURIComponent(parsedUrl.password);
  const database = decodeURIComponent(parsedUrl.pathname.substring(1));
  const port = parsedUrl.port ? Number(parsedUrl.port) : 3306;

  const connectionLimit =
    Number(
      parsedUrl.searchParams.get("connection_limit") ||
      parsedUrl.searchParams.get("connectionLimit")
    ) || 20;

  const connectTimeout =
    Number(
      parsedUrl.searchParams.get("connect_timeout") ||
      parsedUrl.searchParams.get("connectTimeout")
    ) || 10000;

  const acquireTimeout =
    Number(
      parsedUrl.searchParams.get("pool_timeout") ||
      parsedUrl.searchParams.get("poolTimeout")
    ) || 15000;

  const adapter = new PrismaMariaDb({
    host,
    port,
    user,
    password,
    database,
    connectionLimit,
    connectTimeout,
    acquireTimeout,
    // enableKeepAlive: true,
    // keepAliveInitialDelay: 10000,
  });

  const client = new PrismaClient({
    adapter,
    log: ["error"],
  }) as ExtendedPrismaClient;

  client.query = async (text: string, params: any[] = []) => {
    const transformedText = text.replace(/"/g, "`").replace(/\$[0-9]+/g, "?");
    const rows = await client.$queryRawUnsafe<any[]>(transformedText, ...params);
    return { rows };
  };

  return client;
}

export function getPrismaClient(): ExtendedPrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createPrismaClient();
  }

  return globalForPrisma.prisma;
}

const prisma = new Proxy({} as ExtendedPrismaClient, {
  get(_target, prop) {
    const client = getPrismaClient();
    const value = (client as any)[prop];

    if (typeof value === "function") {
      return value.bind(client);
    }

    return value;
  },
});

export default prisma;
 