const fs = require('fs');
const path = require('path');

const deployDir = './deploy';

const filesToCopy = [
  'server.js',
  'package.json',
  'package-lock.json',
  'config.env.example',
  'docs/MOCHAHOST_INSTALL.md',
];

const dirsToCopy = [
  'public',
  'services',
  'scripts',
  'database',
  'lib',
];

function copyFile(src, dest) {
  const destDir = path.dirname(dest);
  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }
  fs.copyFileSync(src, dest);
  console.log(`✓ Copied ${src}`);
}

function copyDir(srcDir, destDir) {
  if (!fs.existsSync(srcDir)) {
    console.log(`✗ Directory not found: ${srcDir}`);
    return;
  }

  fs.mkdirSync(destDir, { recursive: true });

  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);

    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      copyFile(srcPath, destPath);
    }
  }
}

function removeDir(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const entryPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      removeDir(entryPath);
    } else {
      fs.unlinkSync(entryPath);
    }
  }
  fs.rmdirSync(dir);
}

console.log('Creating MochHost deployment package...\n');

removeDir(deployDir);
fs.mkdirSync(deployDir, { recursive: true });

filesToCopy.forEach((file) => {
  if (fs.existsSync(file)) {
    copyFile(file, path.join(deployDir, file));
  } else {
    console.log(`✗ File not found: ${file}`);
  }
});

dirsToCopy.forEach((dir) => {
  copyDir(dir, path.join(deployDir, dir));
});

console.log('\nDeployment package ready in ./deploy');
console.log('Upload ./deploy to /nodejsoptions-backend on MochHost (see docs/MOCHAHOST_INSTALL.md). Do NOT upload to pythonoptions-backend or public_html/optionstrader.');
