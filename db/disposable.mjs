import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";

export function disposableDatabase(t) {
  const project = "commonpot-test-" + randomUUID();
  const env = {
    ...process.env,
    DB_PORT: "0",
    // Local migrations must ignore inherited remote connection settings.
    DB_HOST: "unreachable.invalid",
    DB_NAME: "wrong_database",
    RAILWAY_ENVIRONMENT_NAME: "",
    POSTGRES_PASSWORD: randomBytes(24).toString("hex"),
    MIGRATION_PASSWORD: randomBytes(24).toString("hex"),
    APP_PASSWORD: randomBytes(24).toString("hex"),
  };
  const compose = (...args) => execFileSync("docker", [
    "compose", "-p", project, "-f", "compose.yaml", ...args,
  ], { env, encoding: "utf8" });
  t.after(() => compose("down", "--volumes"));
  compose("up", "-d", "--wait", "--wait-timeout", "60");
  env.DB_PORT = compose("port", "db", "5432").trim().split(":").pop();
  const migrate = () => execFileSync(process.execPath, ["db/migrate.mjs"], { env });
  return { compose, env, migrate };
}
