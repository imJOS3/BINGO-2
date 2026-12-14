// One-off copy of all game data from one MySQL-compatible database to another
// (used to move from Aiven MySQL to TiDB Cloud). Run it by hand:
//
//   node database/copyDatabase.js            copy into empty destination tables
//   node database/copyDatabase.js --vaciar   wipe destination rows first, then copy
//
// It asks for both connection URIs interactively (they are never stored or logged),
// copies rows only (the destination schema must already exist: boot the backend
// against it once), and never touches game_modes, which the backend seeds itself.
import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { lookup } from "node:dns/promises";
import { Resolver } from "node:dns/promises";
import mysql from "mysql2/promise";

// Parent tables first so foreign keys always point to existing rows.
const TABLES = ["users", "games", "bingo_cards", "user_games", "called_numbers"];
const BATCH_SIZE = 200;

const parseUri = (uri) => {
  let url;
  try {
    url = new URL(uri.trim());
  } catch {
    throw new Error(
      "URI no válida. Debe ser como mysql://usuario:contraseña@host:puerto/base " +
        "(sin <PASSWORD>: pon tu contraseña real)."
    );
  }
  if (!url.protocol.startsWith("mysql")) throw new Error("La URI debe empezar por mysql://");
  return {
    host: url.hostname,
    port: Number(url.port) || 3306,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.replace(/^\//, "")),
  };
};

// Some home routers fail to resolve cloud hostnames now and then: fall back to public DNS.
const resolveHost = async (host) => {
  try {
    await lookup(host);
    return host;
  } catch {
    const resolver = new Resolver();
    resolver.setServers(["8.8.8.8", "1.1.1.1"]);
    const [ip] = await resolver.resolve4(host);
    console.log(`DNS local falló para ${host}; usando ${ip}`);
    return ip;
  }
};

const connect = async (config) =>
  mysql.createConnection({
    ...config,
    host: await resolveHost(config.host),
    ssl: { rejectUnauthorized: false, servername: config.host, minVersion: "TLSv1.2" },
    connectTimeout: 20000,
    // Keep values exactly as stored: no timezone shifts, JSON stays as text.
    dateStrings: true,
    timezone: "Z",
    typeCast: (field, next) => (field.type === "JSON" ? field.string("utf8") : next()),
  });

const columnsOf = async (conn, table) => {
  const [rows] = await conn.query(`SHOW COLUMNS FROM \`${table}\``);
  return rows.map((r) => r.Field);
};

const countOf = async (conn, table) => {
  const [[row]] = await conn.query(`SELECT COUNT(*) AS n FROM \`${table}\``);
  return Number(row.n);
};

const copyTable = async (src, dst, table) => {
  const dstColumns = new Set(await columnsOf(dst, table));
  const columns = (await columnsOf(src, table)).filter((c) => dstColumns.has(c));
  const list = columns.map((c) => `\`${c}\``).join(", ");
  const [rows] = await src.query(`SELECT ${list} FROM \`${table}\` ORDER BY id`);

  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const batch = rows.slice(i, i + BATCH_SIZE).map((row) => columns.map((c) => row[c]));
    await dst.query(`INSERT INTO \`${table}\` (${list}) VALUES ?`, [batch]);
  }

  if (rows.length > 0) {
    const maxId = Math.max(...rows.map((r) => Number(r.id) || 0));
    try {
      await dst.query(`ALTER TABLE \`${table}\` AUTO_INCREMENT = ${maxId + 1}`);
    } catch {
      // Some engines rebase the counter on their own; nothing else to do.
    }
  }
  return rows.length;
};

const main = async () => {
  const wipe = process.argv.includes("--vaciar");
  const rl = readline.createInterface({ input: stdin, output: stdout });
  console.log("Copia de datos ORIGEN -> DESTINO. Las URIs no se guardan en ningún sitio.\n");
  const srcUri = await rl.question("URI de ORIGEN (Aiven, Service URI): ");
  const dstUri = await rl.question("URI de DESTINO (TiDB, Connection String con tu contraseña): ");
  rl.close();
  console.clear();

  const src = await connect(parseUri(srcUri));
  const dst = await connect(parseUri(dstUri));
  console.log("Conectado a origen y destino.\n");

  try {
    for (const table of TABLES) {
      const missing = (await columnsOf(dst, table).catch(() => [])).length === 0;
      if (missing) {
        throw new Error(
          `En el destino no existe la tabla "${table}". Arranca antes el backend (Render) ` +
            "conectado a la base nueva para que cree las tablas."
        );
      }
    }

    await dst.query("SET FOREIGN_KEY_CHECKS = 0");

    if (wipe) {
      for (const table of [...TABLES].reverse()) await dst.query(`DELETE FROM \`${table}\``);
      console.log("Tablas del destino vaciadas (game_modes se conserva).\n");
    } else {
      const busy = [];
      for (const table of TABLES) {
        const n = await countOf(dst, table);
        if (n > 0) busy.push(`${table} (${n})`);
      }
      if (busy.length > 0) {
        throw new Error(
          `El destino ya tiene datos en: ${busy.join(", ")}.\n` +
            "Si quieres reemplazarlos, ejecuta: node database/copyDatabase.js --vaciar"
        );
      }
    }

    for (const table of TABLES) {
      const copied = await copyTable(src, dst, table);
      const [before, after] = [await countOf(src, table), await countOf(dst, table)];
      const ok = before === after ? "OK" : "REVISAR";
      console.log(`${table.padEnd(15)} copiadas ${String(copied).padStart(5)}  ${ok}`);
    }

    await dst.query("SET FOREIGN_KEY_CHECKS = 1");
    console.log("\nListo. Reinicia el backend en Render para que recoja los datos.");
  } finally {
    await src.end();
    await dst.end();
  }
};

main().catch((error) => {
  console.error(`\nError: ${error.message}`);
  process.exitCode = 1;
});
