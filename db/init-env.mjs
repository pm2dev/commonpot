import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const template = readFileSync(".env.example", "utf8");
const local = template.replace(/^([A-Z_]+_PASSWORD=)$/gm,
  (_, key) => key + randomBytes(24).toString("hex"),
);
writeFileSync(".env.db", local, { flag: "wx", mode: 0o600 });
