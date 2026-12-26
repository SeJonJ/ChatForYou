const fs = require('fs');

/** 저장·사용과 같은 두 경로를 먼저 검증하고 파일 내용은 읽지 않고 정리한다. */
function cleanupAuth() {
  const { authPath } = require('./runtime');
  const targets = [authPath(), authPath('E2E_STORAGE_STATE_2')];
  for (const target of targets) {
    fs.rmSync(target, { force: true });
  }
}

if (require.main === module) {
  try {
    cleanupAuth();
    console.log('E2E_AUTH_CLEANUP_COMPLETE');
  } catch {
    console.error('E2E_AUTH_CLEANUP_FAILED');
    process.exitCode = 1;
  }
}

module.exports = { cleanupAuth };
