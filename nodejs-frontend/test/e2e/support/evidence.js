const fs = require('fs');
const path = require('path');

function redact(value) {
  return String(value)
    .replace(/Bearer\s+[^\s,;"'}]+/gi, 'Bearer [REDACTED]')
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, '[REDACTED]')
    .replace(/((?:token|password|secret|authorization|sessionId)\s*["']?\s*[:=]\s*["']?)[^\s,;"'}]+/gi, '$1[REDACTED]')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[EMAIL]')
    .replace(/\b[A-Za-z0-9_+/=-]{40,}\b/g, '[LONG_VALUE]')
    .replace(/https?:\/\/[^\s"']+/g, value => {
      try { const url = new URL(value); return url.origin + url.pathname; } catch { return '[URL]'; }
    })
    .slice(0, 500);
}

/** 비밀값을 제거한 오류만 로컬에 모아 전후 결과를 비교한다. */
function collectErrors(page) {
  const errors = [];
  page.on('console', message => {
    if (message.type() === 'error') errors.push({ type: 'console', message: redact(message.text()) });
  });
  page.on('pageerror', error => errors.push({ type: 'pageerror', name: error.name, message: redact(error.message) }));
  page.on('response', response => {
    if (response.status() >= 400 && response.url().includes('/static/vendor/')) {
      errors.push({ type: 'vendor-response', status: response.status(), message: redact(response.url()) });
    }
  });
  page.on('requestfailed', request => {
    if (request.url().includes('/static/vendor/')) errors.push({ type: 'vendor-request', message: redact(request.url()) });
  });
  return errors;
}

function saveEvidence(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2), { mode: 0o600 });
}

function newErrors(errors, baselinePath) {
  if (!fs.existsSync(baselinePath)) return errors;
  const known = new Set(JSON.parse(fs.readFileSync(baselinePath, 'utf8')).map(row => JSON.stringify(row)));
  return errors.filter(row => !known.has(JSON.stringify(row)));
}

module.exports = { collectErrors, saveEvidence, newErrors };
