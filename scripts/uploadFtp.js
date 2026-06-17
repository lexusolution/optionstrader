require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Client } = require('basic-ftp');

const LOCAL_DIR = path.join(__dirname, '..', 'deploy');
const REMOTE_DIR = (process.env.FTP_REMOTE_DIR || '/nodejsoptions-backend')
  .replace(/\\/g, '/')
  .replace(/\/+/g, '/')
  .replace(/^\/?/, '/');

function countFiles(dir) {
  let count = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    count += entry.isDirectory() ? countFiles(full) : 1;
  }
  return count;
}

async function verifyUpload(client, remoteDir) {
  const files = [];
  async function walk(dir) {
    const listing = await client.list(dir);
    for (const entry of listing) {
      if (entry.name === '.' || entry.name === '..') continue;
      const remotePath = `${dir}/${entry.name}`.replace(/\/+/g, '/');
      if (entry.isDirectory) {
        await walk(remotePath);
      } else if (entry.isFile) {
        files.push(remotePath);
      }
    }
  }
  await walk(remoteDir);
  return files;
}

async function main() {
  if (!process.env.FTP_PASS) {
    console.error('Set FTP_PASS environment variable before running.');
    process.exit(1);
  }

  if (!fs.existsSync(LOCAL_DIR)) {
    console.error('Deploy folder missing. Run: node deploy.js');
    process.exit(1);
  }

  const localFileCount = countFiles(LOCAL_DIR);
  const client = new Client(120000);
  client.ftp.verbose = false;

  try {
    await client.access({
      host: process.env.FTP_HOST || 'ftp.dchomelocator.com',
      user: process.env.FTP_USER || 'cursor@dchomelocator.com',
      password: process.env.FTP_PASS,
      secure: false,
    });

    console.log(`Uploading ${localFileCount} files to ${REMOTE_DIR} ...`);
    await client.ensureDir(REMOTE_DIR);
    await client.cd(REMOTE_DIR);
    await client.uploadFromDir(LOCAL_DIR, '.');
    await client.cd('/');

    const remoteFiles = await verifyUpload(client, REMOTE_DIR);
    console.log(`\nUpload complete -> ${REMOTE_DIR}`);
    console.log(`Remote files: ${remoteFiles.length}`);
    remoteFiles.slice(0, 10).forEach((f) => console.log(`  ${f}`));
    if (remoteFiles.length > 10) {
      console.log(`  ... and ${remoteFiles.length - 10} more`);
    }

    if (remoteFiles.length < localFileCount) {
      console.warn(`Warning: expected ~${localFileCount} files, found ${remoteFiles.length}`);
      process.exitCode = 1;
    }
  } catch (err) {
    console.error('Upload failed:', err.message);
    process.exit(1);
  } finally {
    client.close();
  }
}

main();
