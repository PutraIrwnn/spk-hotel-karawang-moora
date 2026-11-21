import { loadConfig } from '../config.ts';
import { closeDatabaseGracefully, openDatabase } from '../db/connection.ts';
import { migrateAndSeed, resetCatalogToBaseline } from '../db/migrate-and-seed.ts';
import { getAllHotelsWithFacilities } from '../db/repository.ts';

function main(): void {
  const config = loadConfig();
  const db = openDatabase(config.dbPath);
  try {
    migrateAndSeed(db, {
      adminUsername: config.adminUsername,
      adminPassword: config.adminPassword,
    });
    const rev = resetCatalogToBaseline(db);
    const hotels = getAllHotelsWithFacilities(db);
    console.log(
      `[db:reset-seed] Berhasil reset katalog ke baseline artikel (${hotels.length} hotel, checksum: ${rev.checksum}, db: ${config.dbPath}).`,
    );
  } finally {
    closeDatabaseGracefully(db);
  }
}

main();
