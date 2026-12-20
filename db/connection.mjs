import postgres from "postgres";

// Railway resolves private names within the active environment.
export function connect(user, password) {
  const { DB_HOST, DB_NAME, DB_PORT, RAILWAY_ENVIRONMENT_NAME } = process.env;
  if (!password) throw new Error("Missing database credentials");
  if (RAILWAY_ENVIRONMENT_NAME && (DB_HOST !== "postgres.railway.internal" || !DB_NAME || !DB_PORT)) {
    throw new Error("Expected the environment-local Postgres service");
  }
  return postgres({
    host: RAILWAY_ENVIRONMENT_NAME ? DB_HOST : "127.0.0.1",
    port: Number(DB_PORT || 55432),
    database: RAILWAY_ENVIRONMENT_NAME ? DB_NAME : "commonpot",
    user,
    password,
    max: 1,
    connect_timeout: 5,
    idle_timeout: 10,
    onnotice: () => {},
  });
}
