// Node >= 22.12. Creates a fresh, ignored local .env; never overwrites existing credentials.
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
const app = randomBytes(32).toString('hex');
const admin = randomBytes(32).toString('hex');
const origin = process.argv.includes('--dev') ? 'http://localhost:5173' : 'http://localhost:4000';
try {
  writeFileSync('.env', [
    '# Private to this installation. Do not copy into the image, repository or tickets.',
    'APP_ORIGIN=' + origin, 'PULSE_PORT=4000', 'DB_BOOTSTRAP_PASSWORD=' + admin, 'DB_APP_PASSWORD=' + app,
    'DATABASE_URL=postgresql://pulsex_app:' + app + '@127.0.0.1:55432/pulsex', ''
  ].join('\n'), { flag: 'wx', mode: 0o600 });
  console.log('Created .env. Keep it private; do not regenerate after the database is initialized.');
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  console.error('Existing .env preserved. Edit APP_ORIGIN manually to switch modes.');
  process.exitCode = 1;
}
