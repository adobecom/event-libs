import { getEventServiceEnv } from './utils.js';

const PII_KEY_PATTERN = /email|name|phone|address|token|password|dob|birthdate/i;
const LOGGER_CHECK_MS = 500;
const LOGGER_CHECK_LIMIT = 60;
const MAX_WAITING_LOGS = 50;

// Event-libs runs before the site calls Milo's loadLana(), so early messages wait here.
const waitingLogs = [];
let loggerCheck = null;

function redactPii(key, value) {
  if (key && PII_KEY_PATTERN.test(key)) return '[REDACTED]';
  return value;
}

function serializeLogData(data) {
  if (typeof data === 'string') return data;
  if (data instanceof Error) return `${data.name}: ${data.message}`;
  if (typeof Response !== 'undefined' && data instanceof Response) {
    return `status=${data.status} ok=${data.ok} url=${data.url}`;
  }
  try {
    return JSON.stringify(data, redactPii);
  } catch (e) {
    return String(data);
  }
}

function getClientContext() {
  try {
    const { userAgent, language } = navigator;
    const viewport = `${window.innerWidth}x${window.innerHeight}`;
    const { name: env } = getEventServiceEnv();
    return `ua=${userAgent},viewport=${viewport},lang=${language},env=${env}`;
  } catch {
    return '';
  }
}

function stopLoggerCheck() {
  clearInterval(loggerCheck);
  loggerCheck = null;
}

function sendWaitingLogs() {
  if (!window.lana?.log) return;
  stopLoggerCheck();
  waitingLogs.splice(0).forEach((args) => window.lana.log(...args));
}

function waitForLogger() {
  if (loggerCheck) return;
  let checksLeft = LOGGER_CHECK_LIMIT;
  loggerCheck = setInterval(() => {
    checksLeft -= 1;
    if (checksLeft <= 0) stopLoggerCheck();
    sendWaitingLogs();
  }, LOGGER_CHECK_MS);
}

function send(severity, scope, message, data) {
  const suffix = data === undefined ? '' : `: ${serializeLogData(data)}`;
  const context = ['warning', 'error', 'critical'].includes(severity)
    ? ` | ${getClientContext()}`
    : '';
  const options = { tags: scope, severity };
  if (severity === 'critical') options.sampleRate = 100;
  else if (severity === 'error') options.sampleRate = 10;
  const args = [`[${scope}] ${message}${suffix}${context}`, options];
  sendWaitingLogs();
  if (window.lana?.log) {
    window.lana.log(...args);
    return;
  }
  if (waitingLogs.length < MAX_WAITING_LOGS) waitingLogs.push(args);
  waitForLogger();
}

export function logDebug(scope, message, data) {
  send('debug', scope, message, data);
}

export function logInfo(scope, message, data) {
  send('info', scope, message, data);
}

export function logWarning(scope, message, data) {
  send('warning', scope, message, data);
}

export function logError(scope, message, data) {
  send('error', scope, message, data);
}

export function logCritical(scope, message, data) {
  send('critical', scope, message, data);
}
