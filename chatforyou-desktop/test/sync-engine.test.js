const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const SyncEngine = require('../build-scripts/lib/sync-engine');

const allowed = [
  'static/vendor/jquery/jquery.min.map',
  'static/vendor/bootstrap/css/bootstrap.min.css.map',
  'static/vendor/bootstrap/js/bootstrap.bundle.min.js.map'
];
const excluded = [
  'static/vendor/jquery/jquery.js.map',
  'static/vendor/jquery/jquery.min.map.map',
  'static/vendor/bootstrap/js/bootstrap.min.js.map',
  'static/vendor/bootstrap/js/bootstrap.bundle.js.map',
  'static/vendor/bootstrap/css/bootstrap.css.map',
  'static/js/application.js.map',
  'static/vendor/jquery/other/jquery.min.map',
  'nested/static/vendor/jquery/jquery.min.map',
  'static/vendor/jquery/jquery.tmp',
  'static/vendor/jquery/jquery.log',
  'node_modules/static/vendor/jquery/jquery.min.map',
  '.git/static/vendor/jquery/jquery.min.map'
];

function fixture() {
  const parent = path.resolve(__dirname, '../../.test-temp/feat_162_frontend_desktop_security_update/final-qa/sync-fixtures');
  fs.mkdirSync(parent, { recursive: true });
  const root = fs.mkdtempSync(path.join(parent, 'sync-'));
  const sourceDir = path.join(root, 'source');
  const targetDir = path.join(root, 'target');
  for (const directory of [sourceDir, targetDir]) fs.mkdirSync(directory);
  const logger = { info() {}, debug() {}, warn() {}, error() {} };
  const engine = new SyncEngine({ sourceDir, targetDir, createBackup: false, logger });
  return { root, sourceDir, targetDir, engine };
}

test('정확한 vendor map 3개만 source·target 양쪽 root에서 허용한다', () => {
  const { root, sourceDir, targetDir, engine } = fixture();
  try {
    for (const directory of [sourceDir, targetDir]) {
      for (const relative of allowed) {
        const absolute = path.join(directory, relative);
        assert.equal(engine.shouldExclude(path.basename(absolute), absolute), false, relative);
      }
      for (const relative of excluded) {
        const absolute = path.join(directory, relative);
        assert.equal(engine.shouldExclude(path.basename(absolute), absolute), true, relative);
      }
    }
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('허용 이름만으로는 예외가 되지 않고 root 밖·접두사가 닮은 형제 경로를 거부한다', () => {
  const { root, sourceDir, engine } = fixture();
  try {
    for (const directory of [root, sourceDir + '-other', path.join(sourceDir, '..', 'outside')]) {
      for (const relative of allowed) {
        const absolute = path.join(directory, relative);
        assert.equal(engine.shouldExclude(path.basename(absolute), absolute), true, absolute);
      }
    }
    assert.equal(engine.shouldExclude('jquery.min.map'), true);
    assert.equal(engine.shouldExclude('bootstrap.bundle.min.js.map'), true);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('경로 구분자·중간 디렉터리 경계는 정규화하되 비슷한 디렉터리는 허용하지 않는다', () => {
  const { root, sourceDir, engine } = fixture();
  try {
    const absolute = path.join(sourceDir, 'static', 'vendor', 'jquery', '.', 'nested', '..', 'jquery.min.map');
    assert.equal(engine.shouldExclude(path.basename(absolute), absolute), false);
    for (const relative of ['static/vendor/jquery2/jquery.min.map', 'static/vendor2/jquery/jquery.min.map', 'static2/vendor/jquery/jquery.min.map']) {
      const candidate = path.join(sourceDir, relative);
      assert.equal(engine.shouldExclude(path.basename(candidate), candidate), true);
    }
    const foreignSeparator = path.sep === '/' ? '\\' : '/';
    const foreign = allowed[0].split('/').join(foreignSeparator);
    if (path.sep === '/') assert.equal(engine.shouldExclude('jquery.min.map', path.join(sourceDir, foreign)), true);
    else assert.equal(engine.shouldExclude('jquery.min.map', sourceDir + '/' + foreign), false);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('실제 복사와 양쪽 파일 목록은 같은 3map·일반 실행 파일만 포함한다', async () => {
  const { root, sourceDir, targetDir, engine } = fixture();
  try {
    const normal = 'static/js/application.js';
    for (const relative of [...allowed, ...excluded, normal]) {
      const absolute = path.join(sourceDir, relative);
      fs.mkdirSync(path.dirname(absolute), { recursive: true });
      fs.writeFileSync(absolute, Buffer.from(relative + '\n\u0000\u00ff'));
    }
    await engine.copyDirectory(sourceDir, targetDir);
    const expected = [...allowed, normal].sort();
    for (const directory of [sourceDir, targetDir]) {
      assert.deepEqual(engine.getFileList(directory).map(file => path.relative(directory, file).split(path.sep).join('/')).sort(), expected);
    }
    for (const relative of expected) assert.deepEqual(fs.readFileSync(path.join(targetDir, relative)), fs.readFileSync(path.join(sourceDir, relative)));
    for (const relative of excluded) assert.equal(fs.existsSync(path.join(targetDir, relative)), false, relative);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('백업에서 롤백할 때 허용한 vendor map 3개를 복원한다', async () => {
  const { root, targetDir, engine } = fixture();
  try {
    const ordinaryMap = 'static/js/application.js.map';
    for (const relative of [...allowed, ordinaryMap]) {
      const file = path.join(targetDir, relative);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, relative);
    }

    await engine.createBackup();
    for (const relative of allowed) {
      assert.equal(fs.readFileSync(path.join(engine.backupPath, relative), 'utf8'), relative);
    }
    await engine.rollback();

    for (const relative of allowed) {
      assert.equal(fs.readFileSync(path.join(targetDir, relative), 'utf8'), relative);
    }
    assert.equal(fs.existsSync(path.join(targetDir, ordinaryMap)), false);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
