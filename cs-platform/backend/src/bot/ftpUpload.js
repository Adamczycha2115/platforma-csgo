import ftp from "basic-ftp";
import dotenv from "dotenv";
import fs from "fs/promises";
import os from "os";
import path from "path";

dotenv.config();

export async function uploadMatchJson({ remotePath, content }) {
    const client = new ftp.Client();
    client.ftp.verbose = false;

    // plik tymczasowy
    const tmpFile = path.join(os.tmpdir(), `get5_${Date.now()}.json`);

    try {
        // 1) zapis do pliku
        await fs.writeFile(tmpFile, content, "utf-8");

        // 2) połączenie FTP
        await client.access({
            host: process.env.FTP_HOST,
            port: Number(process.env.FTP_PORT || 21),
            user: process.env.FTP_USER,
            password: process.env.FTP_PASS,
            secure: false,
        });

        // 3) upewnij się, że folder istnieje
        const dir = remotePath.substring(0, remotePath.lastIndexOf("/"));
        await client.ensureDir(dir);

        // 4) upload pliku
        await client.uploadFrom(tmpFile, remotePath);
    } finally {
        client.close();
        // 5) sprzątanie
        try { await fs.unlink(tmpFile); } catch {}
    }
}
