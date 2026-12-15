require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is missing from .env');
  const url = new URL(process.env.DATABASE_URL);
  console.log(`Database: ${url.hostname}:${url.port || 5432}${url.pathname}; user: ${url.username}`);
  console.log('Enter the existing PostgreSQL password in the secure prompt.');
  const prompt = spawnSync('powershell.exe', ['-NoProfile', '-Command',
    "$dbSecret = Read-Host 'PostgreSQL password' -AsSecureString; $dbPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($dbSecret); try { [Console]::Out.Write([Runtime.InteropServices.Marshal]::PtrToStringBSTR($dbPtr)) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($dbPtr) }",
  ], { stdio: ['inherit', 'pipe', 'inherit'], encoding: 'utf8' });
  if (prompt.status !== 0 || !prompt.stdout) throw new Error('Password input cancelled or empty');
  url.password = prompt.stdout;
  const connection = url.toString();
  const client = new PrismaClient({ datasourceUrl: connection, log: [] });
  try {
    await client.$connect();
    await client.$queryRaw`SELECT 1`;
  } catch (error) {
    const code = error.errorCode || error.code;
    throw new Error(code === 'P1000' ? 'Password rejected. .env was not changed.' : `Database connection failed (${code || 'unknown'}). .env was not changed.`);
  } finally { await client.$disconnect(); }
  const file = path.resolve('.env');
  const text = fs.readFileSync(file, 'utf8');
  const line = `DATABASE_URL=${JSON.stringify(connection)}`;
  fs.writeFileSync(file, /^\s*DATABASE_URL\s*=.*$/m.test(text)
    ? text.replace(/^\s*DATABASE_URL\s*=.*$/m, () => line) : `${text}\n${line}\n`);
  console.log('Database connection verified. .env updated. Restart gateway and worker.');
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
