import * as fs from "fs";
import * as path from "path";

export function loadEnv(): void {
  // .env dosyasını bulmak için process.cwd() konumundan yukarı doğru 4 dizin kontrol et (monorepo yapıları için)
  let dir = process.cwd();
  let envPath = path.join(dir, ".env");
  
  for (let i = 0; i < 4; i++) {
    if (fs.existsSync(envPath)) {
      break;
    }
    const parentDir = path.dirname(dir);
    if (parentDir === dir) {
      break;
    }
    dir = parentDir;
    envPath = path.join(dir, ".env");
  }

  if (fs.existsSync(envPath)) {
    const raw = fs.readFileSync(envPath, "utf-8");
    const lines = raw.split(/\r?\n/);
    
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const index = trimmed.indexOf("=");
      if (index > 0) {
        const key = trimmed.slice(0, index).trim();
        let val = trimmed.slice(index + 1).trim();
        
        // Tırnakları kaldır
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        
        // Zaten tanımlanmış olan process.env değişkenlerini ezme (CLI üzerinden geçilebilir)
        if (process.env[key] === undefined) {
          process.env[key] = val;
        }
      }
    }
  }
}
