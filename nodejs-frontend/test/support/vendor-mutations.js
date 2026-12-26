const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const frontendRoot = path.resolve(__dirname, '../..');
const evidenceRoot = path.resolve(frontendRoot, '../.test-temp/feat_162_frontend_desktop_security_update/web-contract-qa/mutations');
const original = fs.readFileSync(path.join(frontendRoot, 'vite.config.js'), 'utf8');
const start = original.indexOf('export function copyVendorLibraries(');
const end = original.indexOf('\n/**', start);
if (start < 0 || end < 0) throw new Error('MUTATION_SUBJECT_NOT_FOUND');
const subject = original.slice(start, end);
const mutations = [
    { id: 'missing-source', title: '원본 누락', guard: 'if (!fs.existsSync(absoluteSource) || !fs.statSync(absoluteSource).isFile()) {' },
    { id: 'version-mismatch', title: '버전 불일치', guard: String.raw`if (!/^\d+\.\d+\.\d+$/.test(expectedVersion || '') || installed.version !== expectedVersion) {` },
    { id: 'destination-collision', title: '경로 충돌', guard: 'if (fs.existsSync(absoluteDestination)) {' },
];
fs.mkdirSync(evidenceRoot, { recursive: true });
const results = [];
for (const mutation of mutations) {
    if (subject.split(mutation.guard).length !== 2) throw new Error('MUTATION_GUARD_NOT_UNIQUE:' + mutation.id);
    const directory = fs.mkdtempSync(path.join(evidenceRoot, mutation.id + '-'));
    const root = path.join(directory, 'frontend');
    fs.mkdirSync(path.join(root, 'test'), { recursive: true });
    for (const file of ['package.json', 'package-lock.json', 'test/vendorSupply.test.js']) {
        fs.copyFileSync(path.join(frontendRoot, file), path.join(root, file));
    }
    fs.symlinkSync(path.join(frontendRoot, 'node_modules'), path.join(root, 'node_modules'), 'junction');
    const mutated = original.slice(0, start) + subject.replace(mutation.guard, 'if (false) {') + original.slice(end);
    fs.writeFileSync(path.join(root, 'vite.config.js'), mutated);
    const report = path.join(directory, 'report.json');
    const child = spawnSync(process.execPath, [
        path.join(frontendRoot, 'node_modules/vitest/vitest.mjs'), 'run',
        '--root', root, '--config', path.join(root, 'vite.config.js'),
        'test/vendorSupply.test.js', '-t', mutation.title,
        '--reporter=json', '--outputFile=' + report,
    ], { cwd: root, encoding: 'utf8', timeout: 30000 });
    fs.writeFileSync(path.join(directory, 'run.log'), (child.stdout || '') + (child.stderr || ''));
    const parsed = fs.existsSync(report) ? JSON.parse(fs.readFileSync(report, 'utf8')) : {};
    const failed = parsed.numFailedTests;
    const caught = child.status === 1 && failed === 1;
    results.push({ id: mutation.id, privateCopy: root, exitCode: child.status, failedTests: failed ?? null, caught });
    // 실제 설치본은 링크로 읽기만 하며 private 프로젝트와 fixture만 정리한다.
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(path.join(directory, '.test-temp'), { recursive: true, force: true });
}
const summary = { node: process.version, sourceSha256: crypto.createHash('sha256').update(original).digest('hex'), results };
fs.writeFileSync(path.join(evidenceRoot, 'result.json'), JSON.stringify(summary, null, 2) + '\n');
console.log(JSON.stringify(summary));
if (results.some(result => !result.caught)) process.exitCode = 1;
