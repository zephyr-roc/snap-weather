import { existsSync, renameSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { resolve } from 'node:path';

const cfConfig = resolve('cloudflare.config.ts');
const cfBackup = resolve('.cloudflare.config.ts.bak');
let renamed = false;

try {
  // vinext 在检测到 cloudflare.config.ts 时会强制要求 @cloudflare/vite-plugin；
  // 构建通用 Node/EdgeOne SSR 产物时临时隐藏该文件并在 finally 中恢复。
  if (existsSync(cfConfig)) {
    renameSync(cfConfig, cfBackup);
    renamed = true;
  }

  execSync('vite build', {
    stdio: 'inherit',
    env: { ...process.env, DEPLOY_TARGET: 'edgeone' },
  });
} finally {
  if (renamed && existsSync(cfBackup)) {
    renameSync(cfBackup, cfConfig);
  }
}
