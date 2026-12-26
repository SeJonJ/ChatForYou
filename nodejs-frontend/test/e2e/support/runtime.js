const fs = require('fs');
const path = require('path');

const frontendRoot = path.resolve(__dirname, '../../..');
const projectRoot = path.dirname(frontendRoot);
const baseURL = (process.env.E2E_BASE_URL || 'http://localhost:3000/chatforyou').replace(/\/$/, '');
const apiURL = (process.env.E2E_API_BASE_URL || 'https://localhost:8443/chatforyou/api').replace(/\/$/, '');
const isBaseline = process.env.E2E_BASELINE === '1';
const artifactRoot = path.join(projectRoot, '.test-temp/feat_162_frontend_desktop_security_update');
const artifactSet = process.env.E2E_ARTIFACT_SET || (isBaseline ? 'baseline' : 'after');
if (!/^[a-z0-9-]+$/.test(artifactSet)) throw new Error('E2E_ARTIFACT_SET_INVALID');
const artifactDir = path.join(artifactRoot, artifactSet, 'web');
const captureArgs = [
  '--use-fake-device-for-media-stream',
  '--use-fake-ui-for-media-stream',
  '--auto-select-desktop-capture-source=Entire screen',
  '--allow-http-screen-capture',
  '--autoplay-policy=no-user-gesture-required'
];

function authPath(variable = 'E2E_STORAGE_STATE') {
  const defaultName = variable === 'E2E_STORAGE_STATE_2' ? 'user2.json' : 'user1.json';
  const authRoot = path.join(frontendRoot, 'test/e2e/.auth');
  const target = path.resolve(frontendRoot, process.env[variable] || path.join(authRoot, defaultName));
  const invalidPath = '로그인 상태 경로는 test/e2e/.auth/ 안의 일반 파일이어야 합니다.';
  if (!target.startsWith(authRoot + path.sep)) throw new Error(invalidPath);

  const components = path.relative(frontendRoot, target).split(path.sep);
  const filename = components.pop();
  let directory = frontendRoot;
  for (const component of components) {
    directory = path.join(directory, component);
    const entry = fs.lstatSync(directory, { throwIfNoEntry: false });
    if (entry && !entry.isDirectory()) throw new Error(invalidPath);
  }

  const entry = fs.lstatSync(path.join(directory, filename), { throwIfNoEntry: false });
  if (entry && (!entry.isFile() || entry.nlink !== 1)) throw new Error(invalidPath);
  return target;
}

async function backendAvailable() {
  const target = new URL(apiURL);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(target.hostname)) {
    throw new Error('E2E 백엔드는 로컬 주소여야 합니다.');
  }
  try {
    const response = await fetch(apiURL + '/chat/room/list', { signal: AbortSignal.timeout(3000) });
    return response.ok;
  } catch {
    return false;
  }
}

function hasAuth(variable = 'E2E_STORAGE_STATE') {
  return fs.existsSync(authPath(variable));
}

module.exports = { frontendRoot, projectRoot, baseURL, apiURL, isBaseline, artifactRoot, artifactDir, captureArgs, authPath, hasAuth, backendAvailable };
