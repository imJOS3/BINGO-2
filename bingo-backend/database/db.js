import { Sequelize } from "sequelize";
import net from "node:net";
import { Resolver } from "node:dns/promises";
import dotenv from "dotenv";

dotenv.config();

const sslMode = (process.env.DB_SSL_MODE || "").toUpperCase();
const useSsl =
  process.env.DB_SSL === "true" ||
  process.env.DB_SSL === "1" ||
  sslMode === "REQUIRED" ||
  sslMode === "VERIFY_CA" ||
  sslMode === "VERIFY_IDENTITY";

const dbHost = (process.env.DB_HOST || "").trim();

const resolveDbHost = async (host) => {
  if (!host || net.isIP(host)) return host;

  const resolver = new Resolver();
  resolver.setServers(["8.8.8.8", "1.1.1.1"]);

  try {
    const [ip] = await resolver.resolve4(host);
    console.log(`MySQL host ${host} → ${ip}`);
    return ip;
  } catch (error) {
    console.warn(`No se pudo resolver ${host}: ${error.message}`);
    return host;
  }
};

const createMysql = async () => {
  const resolvedHost = await resolveDbHost(dbHost);
  const env = /** @type {Record<string, string>} */ (process.env);
  return new Sequelize(env.DB_NAME, env.DB_USER, env.DB_PASSWORD, {
    host: resolvedHost,
    port: Number(process.env.DB_PORT) || 3306,
    dialect: "mysql",
    logging: false,
    pool: {
      max: 5,
      min: 0,
      acquire: 30000,
      idle: 10000,
    },
    dialectOptions: {
      connectTimeout: 20000,
      ...(useSsl
        ? {
            ssl: {
              require: true,
              // Encrypted without verifying the CA; hosted MySQL (TiDB Cloud) only needs TLS.
              rejectUnauthorized: false,
              servername: dbHost,
            },
          }
        : {}),
    },
  });
};

// Tests run against an isolated in-memory SQLite database (DB_DIALECT=sqlite),
// never against MySQL.
const createSqlite = () =>
  new Sequelize({
    dialect: "sqlite",
    storage: process.env.DB_STORAGE || ":memory:",
    logging: false,
  });

const db = process.env.DB_DIALECT === "sqlite" ? createSqlite() : await createMysql();

export default db;
