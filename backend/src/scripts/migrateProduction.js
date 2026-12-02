import { assertSafeProductionMigration } from "./productionMigrationGuard.js";

async function main() {
  const target = assertSafeProductionMigration(process.env);
  console.log(
    `[PRODUCTION MIGRATION] Authorized target: ${target.host}:${target.port}/${target.database}`
  );

  const { runMigrations } = await import("./migrate.js");
  await runMigrations();
}

main().catch((error) => {
  console.error("[PRODUCTION MIGRATION ERROR]", error.message);
  process.exitCode = 1;
});
