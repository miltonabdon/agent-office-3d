#!/usr/bin/env node
// Agent Office 3D — Claude Code hook (standalone, zero dependencies).
//
// Claude Code runs this script for each configured hook event and pipes the
// event JSON to stdin. The script builds a WHITELISTED, privacy-safe payload
// and POSTs it to the local Agent Office service on 127.0.0.1.
//
// Guarantees (this script must never interfere with Claude Code):
//   - always exits with code 0 and never writes to stdout
//   - writes to stderr only when AGENT_OFFICE_DEBUG=1
//   - stdin is capped at 1 MiB / 3 s, the HTTP request at 1.5 s
//   - every error is swallowed; if the service is not running nothing happens
//   - prompts, tool inputs/outputs, messages, transcript paths and raw error
//     texts NEVER leave this process; the only opt-in exceptions are file base
//     names (shareFileNames) and Bash commands (shareCommands: "summary" =
//     program + subcommand only; true = first line, secrets masked and capped)
//
// Config: $AGENT_OFFICE_HOME/config.json, else <this script dir>/../config.json
// when installed in <data dir>/bin, else ~/.agent-office-3d/config.json.
// Env: AGENT_OFFICE_DISABLED=1 (no-op), AGENT_OFFICE_PORT (port override),
//      AGENT_OFFICE_DEBUG=1 (diagnostics to stderr, never payload contents).
//
// The trailing "--agent-office-3d" argument in the installed command is only an
// ownership marker for the uninstaller; argv is ignored here.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const MAX_STDIN_BYTES = 1024 * 1024;
const STDIN_TIMEOUT_MS = 3000;
const POST_TIMEOUT_MS = 1500;
const HARD_EXIT_MS = 5000;
const TOKEN_HEADER = 'x-agent-office-token';
const PROVIDER = 'claude-code';

const SUBAGENT_TOOLS = new Set(['Agent', 'Task']);
const FILE_TOOLS = new Set(['Read', 'Edit', 'Write', 'NotebookEdit', 'MultiEdit']);
const COMMAND_TOOLS = new Set(['Bash', 'PowerShell']);
const MAX_COMMAND_CHARS = 160;

const RE_EVENT = /^[A-Za-z]{1,64}$/;
const RE_ID = /^[A-Za-z0-9_-]{1,128}$/;
const RE_TOOL = /^[A-Za-z0-9_.:-]{1,128}$/;
const RE_CATEGORY = /^[a-z_]{1,40}$/;
const RE_MODE = /^[A-Za-z_-]{1,40}$/;
// Control characters and bidi overrides are stripped from every free string.
// eslint-disable-next-line no-control-regex
const RE_UNSAFE_CHARS = /[\u0000-\u001f\u007f-\u009f\u202A-\u202E\u2066-\u2069]/g;

function isPlainObject(v) {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Strip unsafe characters and truncate to `max` code points. Returns undefined for non-strings/empty. */
function cleanString(v, max) {
  if (typeof v !== 'string') return undefined;
  const s = v.replace(RE_UNSAFE_CHARS, ' ').replace(/\s+/g, ' ').trim();
  if (!s) return undefined;
  const chars = Array.from(s);
  return chars.length > max ? chars.slice(0, max - 1).join('') + '…' : s;
}

function matching(v, re) {
  return typeof v === 'string' && re.test(v) ? v : undefined;
}

function fileBasename(p) {
  if (typeof p !== 'string') return undefined;
  const parts = p.replace(/[\\/]+$/, '').split(/[\\/]/);
  return cleanString(parts[parts.length - 1], 120);
}

const SECRET_NAME = '(?:pass(?:word|wd)?|pwd|secret|token|api[-_]?key|apikey|access[-_]?key|private[-_]?key|credential|auth|bearer|session|cookie)';
/**
 * Best-effort masking of secrets inside a shell command line. This is NOT a guarantee: it is one more layer
 * on top of the opt-in (`shareCommands`), the first-line-only rule and the length cap.
 */
export function redactCommand(cmd) {
  let s = String(cmd);
  // One full shell word: quoted segments (with backslash escapes), escapes and bare characters, glued together.
  const WORD = String.raw`(?:"(?:[^"\\]|\\.)*"?|'[^']*'?|\\.|[^\s"'\\;&|)])+`;
  // A JSON-ish value, including the escaped form \"value\" found inside a double-quoted -d '...' / "..." body.
  const JSONV = String.raw`(?:\\*"(?:[^"\\]|\\.)*\\*"?|'[^']*'?|[^\s"',}\]\\]+)`;
  const NAME_OPEN = String.raw`(?:\\*["'])?`;
  // Whole URL userinfo: user:pass@, :pass@, token@
  s = s.replace(/(\b[a-z][a-z0-9+.-]*:\/\/)[^\s/@]*@/gi, '$1***@');
  // Authorization / Cookie / Set-Cookie headers: everything up to the closing quote or end of line
  s = s.replace(/(\b(?:proxy-)?authorization\\*["']?\s*[:=]\s*)(?:\\+"(?:[^"\\]|\\(?!"))*\\*"?|"[^"]*"?|'[^']*'?|[^\n"']*)/gi, '$1***');
  s = s.replace(/(\b(?:set-)?cookie\\*["']?\s*[:=]\s*)(?:\\+"(?:[^"\\]|\\(?!"))*\\*"?|"[^"]*"?|'[^']*'?|[^\n"']*)/gi, '$1***');
  s = s.replace(/\b(bearer|basic|token)\s+[A-Za-z0-9._~+/=-]{8,}/gi, '$1 ***');
  // curl -u / --user, attached (-uuser:pass) or separate
  s = s.replace(new RegExp(String.raw`(\s--user[\s=]|\s-u\s*)${WORD}`, 'g'), '$1***');
  // DB / ssh clients: mask EVERY password-like flag inside the command segment (attached or separate value)
  s = s.replace(/\b(?:sshpass|mysql|mysqldump|mariadb|psql|pg_dump|redis-cli)\b(?:"(?:[^"\\]|\\.)*"?|'[^']*'?|\\.|[^|;&\n"'\\])*/gi, (seg) =>
    seg.replace(new RegExp(String.raw`(\s-[pPaw])\s*${WORD}`, 'g'), '$1 ***'),
  );
  // -p with an attached value for any other tool
  s = s.replace(new RegExp(String.raw`(\s-p)(?=\S)${WORD}`, 'g'), '$1***');
  // --password=x / --token x / --api-key "x" (flag name looks secret)
  s = s.replace(new RegExp(String.raw`(--?[A-Za-z-]*${SECRET_NAME}[A-Za-z-]*)(?:["']?\s*[=:]\s*|\s+)${WORD}`, 'gi'), '$1=***');
  // NAME=value / NAME: value / "NAME": "value" / \"NAME\":\"value\" / $env:NAME = "value" when the name looks secret
  s = s.replace(
    new RegExp(String.raw`(${NAME_OPEN}\b[A-Za-z0-9_.-]*${SECRET_NAME}[A-Za-z0-9_.-]*\\*["']?\s*[:=]\s*)${JSONV}`, 'gi'),
    '$1***',
  );
  s = s.replace(new RegExp(String.raw`(\b[A-Za-z0-9_.-]*${SECRET_NAME}[A-Za-z0-9_.-]*=)${WORD}`, 'gi'), '$1***');
  // HTTP headers carrying credentials: -H "X-Api-Key: abc"
  s = s.replace(/(\bx-[A-Za-z-]*(?:key|token|secret|auth)[A-Za-z-]*\\*["']?\s*:\s*)(?:"[^"]*"?|'[^']*'?|[^\s"']+)/gi, '$1***');
  // well-known token shapes and long opaque strings
  s = s.replace(/\b(?:sk|pk|rk)-[A-Za-z0-9_-]{16,}\b/g, '***');
  s = s.replace(/\b(?:gh[pousr]|github_pat)_[A-Za-z0-9_]{20,}\b/g, '***');
  s = s.replace(/\bxox[abprs]-[A-Za-z0-9-]{10,}\b/g, '***');
  s = s.replace(/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g, '***');
  s = s.replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*\b/g, '***');
  s = s.replace(/\b[A-Za-z0-9+/_=-]{32,}\b/g, '***');
  return s;
}

const w = (str) => new Set(str.split(' '));
/**
 * Wrapper programs we look through, with the options we know. `no` take no value, `val` take one separate value.
 * Any other option (long forms, clusters like -nu) makes the summary stop at the wrapper name: fail closed.
 */
const SUMMARY_WRAPPERS = {
  sudo: { no: w('-E -H -n -S -b -i -s -k -K -A -B -P -v'), val: w('-u -g -U -h -p -C -D -R -T -r -t') },
  doas: { no: w('-n -s'), val: w('-u -C') },
  // -S is deliberately absent: it runs a whole command string, so it counts as an unknown option (fail closed).
  env: { no: w('-i -0'), val: w('-u -C') },
  time: { no: w('-p -l -v -a'), val: w('-o -f') },
  nice: { no: w(''), val: w('-n') },
  exec: { no: w('-c -l'), val: w('-a') },
  nohup: { no: w(''), val: w('') },
  command: { no: w('-p -v -V'), val: w('') },
};
/**
 * Known first-level subcommands per tool (anything else, e.g. a file, image, branch or package name, is hidden).
 * Tools with only positional arguments (node, python, make, curl, pytest...) are absent: they show just their name.
 */
const SUMMARY_SUBCOMMANDS = {
  git: w('add commit push pull fetch clone checkout switch branch merge rebase status diff log stash reset restore tag remote show init cherry-pick bisect blame rm mv clean config submodule worktree apply revert'),
  npm: w('install i ci test t run start build publish pack update uninstall audit ls outdated init version exec link rebuild view'),
  pnpm: w('install i add remove run test build dev start publish update exec dlx audit'),
  yarn: w('install add remove run test build dev start publish upgrade'),
  bun: w('install add remove run test build dev start x'),
  deno: w('run test fmt lint check task compile'),
  docker: w('build run ps images pull push exec logs stop start restart rm rmi compose network volume system login'),
  podman: w('build run ps images pull push exec logs stop start restart rm rmi compose'),
  kubectl: w('get apply delete describe logs exec rollout scale config port-forward create patch top'),
  helm: w('install upgrade uninstall list repo template lint'),
  cargo: w('build run test check fmt clippy publish install add clean doc bench update'),
  go: w('build run test fmt vet mod get install generate clean'),
  pip: w('install uninstall list freeze show download'),
  pip3: w('install uninstall list freeze show download'),
  poetry: w('install add run build publish lock update shell'),
  uv: w('sync run pip add lock venv build publish'),
  brew: w('install update upgrade uninstall list search info services tap'),
  gh: w('pr issue repo run workflow auth api release gist'),
  systemctl: w('start stop restart status enable disable reload'),
  terraform: w('init plan apply destroy validate fmt output state'),
  apt: w('install update upgrade remove purge list search'),
  'apt-get': w('install update upgrade remove purge'),
  dnf: w('install update upgrade remove list search'),
  yum: w('install update upgrade remove list search'),
  composer: w('install update require dump-autoload test'),
  dotnet: w('build run test publish restore new'),
  mvn: w('clean test package install verify compile'),
  gradle: w('clean test build assemble check'),
  bundle: w('install exec update'),
  rails: w('server console generate test routes db:migrate'),
  flutter: w('run build test pub doctor clean'),
  swift: w('build run test package'),
};
/** Known second-level words for a few nested commands ("docker compose up", "npm run test"). Others stop at the first level. */
const SUMMARY_NESTED = {
  'docker compose': w('up down build logs ps run exec pull restart stop'),
  'npm run': w('test build dev start lint format typecheck watch serve preview check clean bench coverage e2e storybook'),
  'pnpm run': w('test build dev start lint format typecheck watch serve preview check clean bench coverage e2e storybook'),
  'yarn run': w('test build dev start lint format typecheck watch serve preview check clean bench coverage e2e storybook'),
  'bun run': w('test build dev start lint format typecheck watch serve preview check clean bench coverage e2e storybook'),
  'kubectl rollout': w('status restart undo history'),
  'terraform state': w('list show'),
  'git stash': w('pop list push apply drop'),
  'git submodule': w('update add init status'),
  'gh pr': w('create view list merge checkout status'),
  'gh issue': w('create view list close'),
  'gh run': w('list view watch'),
};
const RE_SUMMARY_PROGRAM = /^[A-Za-z0-9._+-]{1,40}$/;
// NAME=, NAME+=, NAME[idx]=
const RE_ASSIGN = /^[A-Za-z_][A-Za-z0-9_]*(?:\[[^\]]*\])?\+?=/;
// Skipped tokens (assignments, wrapper options and their values) may only hold these characters: anything else
// (quotes, $, `, parentheses, redirections, braces, spaces inside quotes...) fails closed.
const RE_SKIPPED_SAFE = /^[A-Za-z0-9_.+\-/:~=,@%[\]]+$/;
// The raw program word, before taking the basename: a plain path, nothing else.
const RE_RAW_PROGRAM = /^[A-Za-z0-9._+\-/\\:~]+$/;

/**
 * Summary mode: ONLY the program name (basename) and, for well-known tools, a known subcommand (and a known second
 * word for a few nested ones), e.g. "git commit …" or "docker compose up …". Never an argument, flag, path, URL or
 * value, so there is nothing secret-looking to recognise. A trailing "…" tells that more existed and was hidden.
 * Unknown programs show just their name. Fails closed (undefined) when the first word is not a plain program name,
 * or when anything skipped before it holds a quote, an escape or a substitution (the tokenizer is not quote-aware).
 */
export function commandSummary(cmd) {
  if (typeof cmd !== 'string') return undefined;
  // first simple command of the first line
  const first = (cmd.split(/\r?\n/)[0] ?? '').split(/&&|\|\||[;|&]/)[0] ?? '';
  const tokens = first.trim().split(/\s+/).filter(Boolean);
  let i = 0;
  const skipAssignments = () => {
    while (i < tokens.length && RE_ASSIGN.test(tokens[i])) i += 1;
  };
  skipAssignments();
  let stoppedAt; // wrapper name when an option we do not know is met
  while (i < tokens.length && Object.hasOwn(SUMMARY_WRAPPERS, tokens[i])) {
    const wrapper = tokens[i];
    const spec = SUMMARY_WRAPPERS[wrapper];
    i += 1;
    while (i < tokens.length && tokens[i].startsWith('-')) {
      if (spec.no.has(tokens[i])) i += 1;
      else if (spec.val.has(tokens[i])) i += 2;
      else {
        stoppedAt = wrapper;
        break;
      }
    }
    if (stoppedAt) break;
    skipAssignments();
  }
  if (!tokens.slice(0, i).every((t) => RE_SKIPPED_SAFE.test(t))) return undefined;
  if (stoppedAt) return `${stoppedAt} …`;
  const rawProgram = tokens[i];
  if (!rawProgram) return undefined;
  if (!RE_RAW_PROGRAM.test(rawProgram)) return undefined;
  const program = rawProgram.split(/[\\/]/).pop() ?? '';
  if (!RE_SUMMARY_PROGRAM.test(program)) return undefined;
  const words = [program];
  i += 1;
  const known = Object.hasOwn(SUMMARY_SUBCOMMANDS, program) ? SUMMARY_SUBCOMMANDS[program] : undefined;
  if (known && i < tokens.length && known.has(tokens[i])) {
    words.push(tokens[i]);
    i += 1;
    const nested = Object.hasOwn(SUMMARY_NESTED, words.join(' ')) ? SUMMARY_NESTED[words.join(' ')] : undefined;
    if (nested && i < tokens.length && nested.has(tokens[i])) {
      words.push(tokens[i]);
      i += 1;
    }
  }
  return i < tokens.length ? `${words.join(' ')} …` : words.join(' ');
}

/** First line only, secrets masked, then cleaned and capped. Returns undefined when nothing is left. */
function commandDetail(v) {
  if (typeof v !== 'string') return undefined;
  const lines = v.split(/\r?\n/);
  const first = redactCommand(lines[0] ?? '');
  const multi = lines.slice(1).some((l) => l.trim() !== '');
  const cleaned = cleanString(first, MAX_COMMAND_CHARS);
  if (!cleaned) return undefined;
  return multi ? `${cleaned} …` : cleaned;
}

/**
 * Coarse, local classification of a tool failure. The raw error text is only
 * inspected here and never forwarded.
 */
export function classifyToolError(error, isInterrupt) {
  if (isInterrupt === true) return 'interrupted';
  if (typeof error !== 'string') return 'other';
  const e = error.slice(0, 4000);
  if (/interrupt|aborted|cancell?ed by (the )?user/i.test(e)) return 'interrupted';
  if (/timed? ?out|timeout|ETIMEDOUT|deadline exceeded/i.test(e)) return 'timeout';
  if (/does not exist|not found|no such file|ENOENT|cannot find|could not find|unknown file/i.test(e)) return 'not_found';
  if (/permission|EACCES|EPERM|access is denied|not permitted|not allowed|forbidden|unauthori[sz]ed|denied/i.test(e)) {
    return 'permission';
  }
  if (/invalid|validation|malformed|must be|is required|required parameter|expected|unexpected|parse error|InputValidationError/i.test(e)) {
    return 'invalid_input';
  }
  return 'other';
}

/**
 * Build the whitelisted payload sent to the local service.
 * Anything not explicitly listed here is dropped.
 *
 * @param {unknown} raw  hook event JSON from Claude Code
 * @param {{ shareFileNames?: boolean, shareCommands?: boolean | 'summary' }} [options]
 * @returns {Record<string, unknown> | null} null when the input is not a usable hook event
 */
export function sanitizePayload(raw, options = {}) {
  if (!isPlainObject(raw)) return null;
  const event = matching(raw.hook_event_name, RE_EVENT);
  const sessionId = matching(raw.session_id, RE_ID);
  if (!event || !sessionId) return null;

  /** @type {Record<string, unknown>} */
  const out = { hook_event_name: event, session_id: sessionId };
  const put = (key, value) => {
    if (value !== undefined) out[key] = value;
  };

  put('cwd', cleanString(raw.cwd, 1024));
  put('agent_id', matching(raw.agent_id, RE_ID));
  put('agent_type', cleanString(raw.agent_type, 64));
  const toolName = matching(raw.tool_name, RE_TOOL);
  put('tool_name', toolName);
  put('tool_use_id', matching(raw.tool_use_id, RE_ID));
  put('source', matching(raw.source, RE_CATEGORY));
  // `reason` is a category for SessionEnd; PermissionDenied may carry free text, which the regex rejects.
  put('reason', matching(raw.reason, RE_CATEGORY));
  put('notification_type', matching(raw.notification_type, /^[a-z_]{1,64}$/));
  put('permission_mode', matching(raw.permission_mode, RE_MODE));
  if (typeof raw.is_interrupt === 'boolean') out.is_interrupt = raw.is_interrupt;
  put('model', cleanString(raw.model, 100));
  put('session_title', cleanString(raw.session_title, 80));

  if (event === 'StopFailure') {
    put('error_kind', matching(raw.error, RE_CATEGORY));
  } else if (event === 'PostToolUseFailure') {
    out.error_kind = classifyToolError(raw.error, raw.is_interrupt);
  }

  if (toolName && isPlainObject(raw.tool_input)) {
    const input = raw.tool_input;
    /** @type {Record<string, string>} */
    const detail = {};
    if (SUBAGENT_TOOLS.has(toolName)) {
      const description = cleanString(input.description, 100);
      const subagentType = cleanString(input.subagent_type, 64);
      if (description) detail.description = description;
      if (subagentType) detail.subagent_type = subagentType;
    } else if (options.shareFileNames === true && FILE_TOOLS.has(toolName)) {
      const file = fileBasename(input.file_path ?? input.notebook_path);
      if (file) detail.file = file;
    } else if (options.shareCommands && COMMAND_TOOLS.has(toolName) && event === 'PreToolUse') {
      const command = options.shareCommands === 'summary' ? commandSummary(input.command) : options.shareCommands === true ? commandDetail(input.command) : undefined;
      if (command) detail.command = command;
    }
    if (Object.keys(detail).length > 0) out.tool_detail = detail;
  }

  return out;
}

/* --------------------------------- runtime --------------------------------- */

function debug(message) {
  if (process.env.AGENT_OFFICE_DEBUG === '1') {
    try {
      process.stderr.write(`[agent-office-3d hook] ${message}\n`);
    } catch {}
  }
}

function readJsonFile(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    return null;
  }
}

function loadConfig() {
  const candidates = [];
  const home = process.env.AGENT_OFFICE_HOME;
  if (home && home.trim()) {
    candidates.push(path.join(path.resolve(home), 'config.json'));
  } else {
    const scriptDir = path.dirname(fileURLToPath(import.meta.url));
    if (path.basename(scriptDir) === 'bin') candidates.push(path.join(scriptDir, '..', 'config.json'));
    candidates.push(path.join(os.homedir(), '.agent-office-3d', 'config.json'));
  }
  for (const file of candidates) {
    const cfg = readJsonFile(file);
    if (!isPlainObject(cfg) || typeof cfg.token !== 'string' || !/^[a-f0-9]{32,128}$/.test(cfg.token)) continue;
    let port = Number.isInteger(cfg.port) && cfg.port > 0 && cfg.port < 65536 ? cfg.port : 4317;
    const envPort = Number(process.env.AGENT_OFFICE_PORT);
    if (Number.isInteger(envPort) && envPort > 0 && envPort < 65536) port = envPort;
    return { port, token: cfg.token, shareFileNames: cfg.shareFileNames === true, shareCommands: cfg.shareCommands === true ? true : cfg.shareCommands === 'summary' ? 'summary' : false };
  }
  return null;
}

function readStdin() {
  return new Promise((resolve) => {
    const chunks = [];
    let size = 0;
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        process.stdin.removeAllListeners('data');
        process.stdin.pause();
        process.stdin.destroy();
      } catch {}
      resolve(value);
    };
    const timer = setTimeout(() => finish(null), STDIN_TIMEOUT_MS);
    try {
      process.stdin.on('data', (chunk) => {
        size += chunk.length;
        if (size > MAX_STDIN_BYTES) return finish(null);
        chunks.push(chunk);
      });
      process.stdin.on('end', () => finish(Buffer.concat(chunks).toString('utf8')));
      process.stdin.on('error', () => finish(null));
    } catch {
      finish(null);
    }
  });
}

// node:http instead of global fetch: same semantics (AbortController timeout),
// but avoids loading undici, which costs ~30-40 ms per hook call on Windows.
function post(port, token, envelope) {
  return new Promise((resolve) => {
    const body = Buffer.from(JSON.stringify(envelope), 'utf8');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), POST_TIMEOUT_MS);
    const done = (msg) => {
      clearTimeout(timer);
      debug(msg);
      resolve();
    };
    try {
      const req = http.request(
        {
          host: '127.0.0.1',
          port,
          path: `/api/events/${PROVIDER}`,
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'content-length': body.length,
            [TOKEN_HEADER]: token,
          },
          signal: controller.signal,
          agent: false,
        },
        (res) => {
          res.resume();
          res.on('end', () => done(`POST -> HTTP ${res.statusCode}`));
          res.on('error', () => done('response error'));
        },
      );
      req.on('error', (err) => done(`service unreachable (${err && (err.code || err.name)})`));
      req.end(body);
    } catch (err) {
      done(`request failed (${err && err.name})`);
    }
  });
}

async function main() {
  if (process.env.AGENT_OFFICE_DISABLED === '1') return debug('disabled via AGENT_OFFICE_DISABLED=1');
  const text = await readStdin();
  if (!text || !text.trim()) return debug('empty or oversized stdin');
  let raw;
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    return debug('stdin is not valid JSON');
  }
  const cfg = loadConfig();
  if (!cfg) return debug('no valid config.json found (run "npm run setup")');
  const payload = sanitizePayload(raw, { shareFileNames: cfg.shareFileNames, shareCommands: cfg.shareCommands });
  if (!payload) return debug('not a recognizable hook event');
  await post(cfg.port, cfg.token, { v: 1, source: 'hook', ts: Date.now(), payload });
}

function isMainModule() {
  try {
    if (!process.argv[1]) return false;
    const self = fs.realpathSync(fileURLToPath(import.meta.url));
    const entry = fs.realpathSync(path.resolve(process.argv[1]));
    if (self === entry) return true;
    if (process.platform === 'win32' && self.toLowerCase() === entry.toLowerCase()) return true;
    return pathToFileURL(entry).href === import.meta.url;
  } catch {
    return false;
  }
}

if (isMainModule()) {
  // Safety net: never keep Claude Code waiting, whatever happens.
  setTimeout(() => process.exit(0), HARD_EXIT_MS).unref();
  process.on('uncaughtException', (err) => {
    debug(`uncaught: ${err && err.name}`);
    process.exit(0);
  });
  process.on('unhandledRejection', () => process.exit(0));
  main()
    .catch((err) => debug(`failed: ${err && err.name}`))
    .finally(() => process.exit(0));
}
