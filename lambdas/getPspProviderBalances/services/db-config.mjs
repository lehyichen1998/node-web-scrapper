import { getDbSecrets } from "./secretsManagerService.mjs";
const dbsecrets = await getDbSecrets();
const dbConfig = {
    host: dbsecrets.TreasuryDbHost,
    port: dbsecrets.TreasuryDbPort,
    user: dbsecrets.TreasuryDbUser,
    password: dbsecrets.TreasuryDbPassword,
    database: dbsecrets.TreasuryDb,
    ssl: {
        rejectUnauthorized: false
    }
};

export default dbConfig;