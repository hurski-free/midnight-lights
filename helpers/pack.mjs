import fs from 'node:fs';
import path from 'node:path';

const targetArg = process.argv[2];
const outArg = process.argv[3] || 'bundle.txt';

if (!targetArg) {
  console.error('Ошибка: укажите путь к папке.\nПример: node pack.mjs ./src [output.txt]');
  process.exit(1);
}

const TARGET_DIR = path.resolve(targetArg);
const OUT_FILE = path.resolve(outArg);

if (!fs.existsSync(TARGET_DIR) || !fs.statSync(TARGET_DIR).isDirectory()) {
  console.error(`Ошибка: директория не найдена -> ${TARGET_DIR}`);
  process.exit(1);
}

const ALLOWED_EXT = new Set(['.ts', '.tsx', '.js', '.jsx', '.vue', '.css', '.scss', '.json', '.html', '.c', '.h', '.zig', '.rs', '.md']);
const IGNORED_DIRS = new Set(['node_modules', 'dist', 'build', '.git', '.idea', '.vscode']);

function collectFiles(dir, fileList = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.name.startsWith('.') && IGNORED_DIRS.has(entry.name)) continue;

    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      if (!IGNORED_DIRS.has(entry.name)) {
        collectFiles(fullPath, fileList);
      }
    } else if (ALLOWED_EXT.has(path.extname(entry.name).toLowerCase())) {
      if (fullPath !== OUT_FILE) {
        fileList.push(fullPath);
      }
    }
  }

  return fileList;
}

const files = collectFiles(TARGET_DIR).sort();
let output = `ROOT: ${TARGET_DIR}\nTOTAL FILES: ${files.length}\n\n`;

for (const file of files) {
  const relPath = path.relative(TARGET_DIR, file).replace(/\\/g, '/');
  const content = fs.readFileSync(file, 'utf8');

  output += `${'='.repeat(80)}\n`;
  output += `FILE: ${relPath}\n`;
  output += `${'='.repeat(80)}\n`;
  output += `${content.trimEnd()}\n\n`;
}

fs.writeFileSync(OUT_FILE, output, 'utf8');
console.log(`Готово! Собрано файлов: ${files.length} -> ${OUT_FILE} (${(Buffer.byteLength(output) / 1024).toFixed(1)} KB)`);
