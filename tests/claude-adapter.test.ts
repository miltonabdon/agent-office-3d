import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { claudeCodeAdapter, normalizeClaudeCode, CLAUDE_EVENT_MAP } from '../server/adapters/claude-code/index.ts';
import { getAdapter, listAdapters, listProviders, registerAdapter, resetAdapters } from '../server/adapters/index.ts';
import { OfficeEngine } from '../shared/engine.ts';
import type { NormalizedEvent } from '../shared/protocol.ts';
import { classifyToolError, sanitizePayload } from '../integrations/claude-code/hook.mjs';

const NOW = 1_780_000_000_000;
const SID = '29cd8c38-26aa-4aaf-921a-80f9a9d36971';

function env(payload: Record<string, unknown>, extra: Record<string, unknown> = {}) {
  return { v: 1, source: 'hook', ts: NOW, payload, ...extra };
}

function one(payload: Record<string, unknown>, extra: Record<string, unknown> = {}): NormalizedEvent {
  const out = normalizeClaudeCode(env(payload, extra), NOW);
  expect(out).toHaveLength(1);
  return out[0];
}

describe('envelope validation', () => {
  const base = { hook_event_name: 'Stop', session_id: SID };

  it('accepts a valid envelope', () => {
    expect(normalizeClaudeCode(env(base), NOW)).toHaveLength(1);
  });

  it.each([
    ['null', null],
    ['string', 'hello'],
    ['array', [env(base)]],
    ['wrong version', { ...env(base), v: 2 }],
    ['missing version', { source: 'hook', ts: NOW, payload: base }],
    ['bad source', { ...env(base), source: 'browser' }],
    ['payload not object', { ...env(base), payload: 'x' }],
    ['payload array', { ...env(base), payload: [base] }],
  ])('rejects %s', (_name, body) => {
    expect(normalizeClaudeCode(body, NOW)).toEqual([]);
  });

  it('uses the hook timestamp when within ±1 day, else the receive time', () => {
    expect(one(base, { ts: NOW - 5_000 }).ts).toBe(NOW - 5_000);
    expect(one(base, { ts: NOW - 2 * 86_400_000 }).ts).toBe(NOW);
    expect(one(base, { ts: NOW + 2 * 86_400_000 }).ts).toBe(NOW);
    expect(one(base, { ts: Number.NaN }).ts).toBe(NOW);
    expect(one(base, { ts: '123' }).ts).toBe(NOW);
  });

  it('validates session_id, agent_id and tool_name', () => {
    expect(normalizeClaudeCode(env({ ...base, session_id: '../etc/passwd' }), NOW)).toEqual([]);
    expect(normalizeClaudeCode(env({ ...base, session_id: '' }), NOW)).toEqual([]);
    expect(normalizeClaudeCode(env({ ...base, session_id: 'x'.repeat(129) }), NOW)).toEqual([]);
    expect(normalizeClaudeCode(env({ ...base, session_id: 42 }), NOW)).toEqual([]);
    expect(normalizeClaudeCode(env({ ...base, agent_id: 'bad id!' }), NOW)).toEqual([]);
    const ev = one({ ...base, hook_event_name: 'PreToolUse', tool_name: 'rm -rf /' });
    expect(ev.toolName).toBeUndefined();
    expect(one({ ...base, hook_event_name: 'PreToolUse', tool_name: 'mcp__github__create_issue' }).toolName).toBe(
      'mcp__github__create_issue',
    );
  });

  it('caps and cleans strings', () => {
    const ev = one({
      ...base,
      hook_event_name: 'PreToolUse',
      tool_name: 'Agent',
      tool_detail: { description: 'a\u0000b\u202e' + 'x'.repeat(300), subagent_type: 'Explore' },
      model: 'm'.repeat(500),
    });
    expect(ev.detail!.length).toBeLessThanOrEqual(100);
    expect(ev.detail).not.toContain(String.fromCharCode(0));
    expect(ev.detail).not.toContain(String.fromCharCode(0x202e));
    expect(ev.model!.length).toBeLessThanOrEqual(100);
  });

  it('returns [] for unknown events and never throws', () => {
    expect(normalizeClaudeCode(env({ ...base, hook_event_name: 'SomethingNew' }), NOW)).toEqual([]);
    expect(normalizeClaudeCode(env({ ...base, hook_event_name: '__proto__' }), NOW)).toEqual([]);
    expect(normalizeClaudeCode(env({ ...base, hook_event_name: 'toString' }), NOW)).toEqual([]);
    const evil = { v: 1, source: 'hook', ts: NOW, get payload() { throw new Error('boom'); } };
    expect(normalizeClaudeCode(evil, NOW)).toEqual([]);
  });
});

describe('event mapping', () => {
  const expected: Record<string, string> = {
    SessionStart: 'session.start',
    SessionEnd: 'session.end',
    UserPromptSubmit: 'prompt.submit',
    PreToolUse: 'tool.start',
    PostToolUse: 'tool.end',
    PostToolUseFailure: 'tool.error',
    PermissionRequest: 'permission.request',
    PermissionDenied: 'permission.denied',
    Notification: 'notification',
    Stop: 'turn.stop',
    StopFailure: 'turn.error',
    SubagentStart: 'subagent.start',
    SubagentStop: 'subagent.stop',
    PreCompact: 'compact',
    TaskCreated: 'task.created',
    TaskCompleted: 'task.completed',
  };

  it.each(Object.entries(expected))('%s -> %s', (hook, kind) => {
    const ev = one({ hook_event_name: hook, session_id: SID, cwd: 'C:\\Users\\dev\\projects\\demo-app' });
    expect(ev.kind).toBe(kind);
    expect(ev.provider).toBe('claude-code');
    expect(ev.sessionId).toBe(SID);
    expect(ev.projectName).toBe('demo-app');
    expect(ev.projectPath).toBe('C:\\Users\\dev\\projects\\demo-app');
    expect(ev.agentName).toBeUndefined();
    expect(ev.agentRole).toBeUndefined();
    expect(ev.simulated).toBeUndefined();
  });

  it('covers exactly the documented events', () => {
    expect(CLAUDE_EVENT_MAP).toEqual(expected);
  });

  it('maps fields per event', () => {
    expect(one({ hook_event_name: 'SessionStart', session_id: SID, source: 'resume', model: 'claude-opus' })).toMatchObject({
      reason: 'resume',
      model: 'claude-opus',
    });
    expect(one({ hook_event_name: 'SessionEnd', session_id: SID, reason: 'prompt_input_exit' }).reason).toBe('prompt_input_exit');
    expect(one({ hook_event_name: 'Notification', session_id: SID, notification_type: 'permission_prompt' }).notificationType).toBe(
      'permission_prompt',
    );
    expect(one({ hook_event_name: 'StopFailure', session_id: SID, error_kind: 'rate_limit' }).errorKind).toBe('rate_limit');
    const err = one({
      hook_event_name: 'PostToolUseFailure',
      session_id: SID,
      tool_name: 'Bash',
      tool_use_id: 'toolu_1',
      error_kind: 'not_found',
      is_interrupt: false,
    });
    expect(err).toMatchObject({ toolName: 'Bash', toolUseId: 'toolu_1', errorKind: 'not_found', isInterrupt: false });
    const sub = one({ hook_event_name: 'SubagentStart', session_id: SID, agent_id: 'a5a95e46153c7dc1b', agent_type: 'Explore' });
    expect(sub).toMatchObject({ agentId: 'a5a95e46153c7dc1b', agentType: 'Explore' });
    const agentTool = one({
      hook_event_name: 'PreToolUse',
      session_id: SID,
      tool_name: 'Agent',
      tool_detail: { description: 'Review auth module', subagent_type: 'code-reviewer' },
    });
    expect(agentTool).toMatchObject({ detail: 'Review auth module', subagentType: 'code-reviewer' });
    const fileTool = one({ hook_event_name: 'PreToolUse', session_id: SID, tool_name: 'Read', tool_detail: { file: 'C:/x/secret/notes.md' } });
    expect(fileTool.detail).toBe('notes.md');
    // A description on a non-Agent tool is ignored.
    expect(one({ hook_event_name: 'PreToolUse', session_id: SID, tool_name: 'Bash', tool_detail: { description: 'rm stuff' } }).detail).toBeUndefined();
  });

  it('marks simulator events as simulated', () => {
    expect(one({ hook_event_name: 'Stop', session_id: SID }, { source: 'simulator' }).simulated).toBe(true);
  });
});

describe('privacy', () => {
  const SECRETS = [
    'SECRET_PROMPT_TEXT',
    'SECRET_TOOL_INPUT',
    'SECRET_TOOL_RESPONSE',
    'SECRET_LAST_MESSAGE',
    'SECRET_NOTIFICATION_MESSAGE',
    'SECRET_ERROR_TEXT',
    'SECRET_TRANSCRIPT',
    'SECRET_COMMAND',
  ];
  const raw = {
    session_id: SID,
    transcript_path: '/home/u/SECRET_TRANSCRIPT.jsonl',
    agent_transcript_path: '/home/u/SECRET_TRANSCRIPT_2.jsonl',
    cwd: '/home/u/project',
    prompt: 'SECRET_PROMPT_TEXT',
    tool_name: 'Bash',
    tool_input: { command: 'SECRET_COMMAND', description: 'SECRET_TOOL_INPUT' },
    tool_response: { stdout: 'SECRET_TOOL_RESPONSE' },
    last_assistant_message: 'SECRET_LAST_MESSAGE',
    message: 'SECRET_NOTIFICATION_MESSAGE',
    error: 'SECRET_ERROR_TEXT: something failed',
    reason: 'SECRET_ERROR_TEXT free text reason',
    is_interrupt: false,
  };
  const events = Object.keys(CLAUDE_EVENT_MAP);

  it.each(events)('a RAW %s payload posted directly leaks nothing', (hook) => {
    const out = normalizeClaudeCode(env({ ...raw, hook_event_name: hook }), NOW);
    expect(out).toHaveLength(1);
    const json = JSON.stringify(out);
    for (const s of SECRETS) expect(json).not.toContain(s);
  });

  it.each(events)('the hook sanitizer drops secrets for %s', (hook) => {
    const sanitized = sanitizePayload({ ...raw, hook_event_name: hook }, { shareFileNames: true });
    const json = JSON.stringify(sanitized);
    for (const s of SECRETS) expect(json).not.toContain(s);
  });

  it('keeps only the Agent description, never the subagent prompt', () => {
    const s = sanitizePayload({
      ...raw,
      hook_event_name: 'PreToolUse',
      tool_name: 'Agent',
      tool_input: { description: 'Read a.txt content', prompt: 'SECRET_PROMPT_TEXT', subagent_type: 'general-purpose' },
    });
    expect(s?.tool_detail).toEqual({ description: 'Read a.txt content', subagent_type: 'general-purpose' });
    expect(JSON.stringify(s)).not.toContain('SECRET_PROMPT_TEXT');
  });

  it('shares file basenames only when enabled', () => {
    const p = { session_id: SID, hook_event_name: 'PreToolUse', tool_name: 'Edit', tool_input: { file_path: 'C:\\secret\\dir\\app.ts', old_string: 'x' } };
    expect(sanitizePayload(p)?.tool_detail).toBeUndefined();
    expect(sanitizePayload(p, { shareFileNames: true })?.tool_detail).toEqual({ file: 'app.ts' });
  });

  it('classifies tool errors locally', () => {
    expect(classifyToolError('File does not exist. Note: ...', false)).toBe('not_found');
    expect(classifyToolError('EACCES: permission denied', false)).toBe('permission');
    expect(classifyToolError('Command timed out after 120s', false)).toBe('timeout');
    expect(classifyToolError('anything', true)).toBe('interrupted');
    expect(classifyToolError('InputValidationError: bad', false)).toBe('invalid_input');
    expect(classifyToolError('weird', false)).toBe('other');
    expect(classifyToolError({ nope: 1 }, false)).toBe('other');
  });

  it('accepts StopFailure categories only', () => {
    expect(sanitizePayload({ session_id: SID, hook_event_name: 'StopFailure', error: 'rate_limit' })?.error_kind).toBe('rate_limit');
    expect(sanitizePayload({ session_id: SID, hook_event_name: 'StopFailure', error: 'Some free text' })?.error_kind).toBeUndefined();
  });

  it('rejects non-events', () => {
    expect(sanitizePayload(null)).toBeNull();
    expect(sanitizePayload([])).toBeNull();
    expect(sanitizePayload({ session_id: SID })).toBeNull();
    expect(sanitizePayload({ hook_event_name: 'Stop' })).toBeNull();
  });
});

describe('registry', () => {
  it('exposes claude-code and stubs', () => {
    resetAdapters();
    expect(getAdapter('claude-code')).toBe(claudeCodeAdapter);
    expect(listProviders()).toEqual(['claude-code']);
    const ids = listAdapters().map((a) => a.id);
    expect(ids).toEqual(expect.arrayContaining(['claude-code', 'codex', 'opencode', 'gemini-cli', 'openclaw']));
    expect(getAdapter('codex')).toBeUndefined();
    expect(listAdapters().find((a) => a.id === 'codex')!.normalize({}, NOW)).toEqual([]);
    expect(getAdapter('nope')).toBeUndefined();
  });

  it('allows registering an adapter', () => {
    registerAdapter({ id: 'codex', displayName: 'Codex (test)', implemented: true, normalize: () => [] });
    expect(getAdapter('codex')?.displayName).toBe('Codex (test)');
    expect(listProviders()).toContain('codex');
    resetAdapters();
    expect(getAdapter('codex')).toBeUndefined();
  });
});

describe('fixture replay: real Claude Code 2.1.336 session with 3 parallel subagents', () => {
  const lines = fs
    .readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'claude-code-3-subagents.jsonl'), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l) as { offsetMs: number; payload: Record<string, unknown> });

  function replay() {
    let clock = NOW;
    const engine = new OfficeEngine({}, () => clock);
    const all: NormalizedEvent[] = [];
    const sanitizedJson: string[] = [];
    for (const { offsetMs, payload } of lines) {
      clock = NOW + offsetMs;
      const sanitized = sanitizePayload(payload);
      expect(sanitized).not.toBeNull();
      sanitizedJson.push(JSON.stringify(sanitized));
      const events = claudeCodeAdapter.normalize({ v: 1, source: 'hook', ts: clock, payload: sanitized }, clock);
      expect(events).toHaveLength(1);
      for (const ev of events) {
        all.push(ev);
        engine.ingest(ev);
      }
    }
    return { engine, all, sanitizedJson, end: clock };
  }

  it('produces 1 main agent and 3 distinct subagents', () => {
    const { engine } = replay();
    const agents = engine.snapshot().agents;
    const main = agents.filter((a) => a.kind === 'main');
    const subs = agents.filter((a) => a.kind === 'subagent');
    expect(main).toHaveLength(1);
    expect(subs).toHaveLength(3);
    expect(new Set(subs.map((s) => s.key)).size).toBe(3);
    expect(new Set(agents.map((a) => a.deskIndex)).size).toBe(4);
    expect(new Set(agents.map((a) => a.name)).size).toBe(4);
    for (const s of subs) {
      expect(s.parentKey).toBe(main[0].key);
      expect(s.role).toBe('general-purpose');
    }
  });

  it('gives each subagent the Agent tool description as its task', () => {
    const { engine } = replay();
    const subs = engine.snapshot().agents.filter((a) => a.kind === 'subagent');
    const byId = Object.fromEntries(subs.map((s) => [s.agentId, s.currentTask]));
    expect(byId).toEqual({
      a5a95e46153c7dc1b: 'Read a.txt content',
      a5307214be2ef44e5: 'Read b.txt content',
      ab29debabfe61a385: 'Read c.txt content',
    });
  });

  it('records the Read failure on the main agent and ends disconnected', () => {
    const { engine } = replay();
    const main = engine.snapshot().agents.find((a) => a.kind === 'main')!;
    expect(main.errorCount).toBe(1);
    expect(main.lastError).toMatchObject({ tool: 'Read', kind: 'not_found' });
    expect(main.state).toBe('disconnected');
    expect(main.projectName).toBe('demo-app');
    for (const s of engine.snapshot().agents.filter((a) => a.kind === 'subagent')) {
      expect(s.errorCount).toBe(0);
      expect(s.state).toBe('disconnected');
    }
  });

  it('never forwards prompts, tool inputs/outputs, messages or transcript paths', () => {
    const { all, sanitizedJson } = replay();
    const forbidden = ['Launch exactly three', 'Reply with its content', 'hello alpha', 'File does not exist', 'transcript', '.jsonl', 'zzz_missing', 'scratch'];
    for (const json of [...sanitizedJson, JSON.stringify(all)]) {
      for (const f of forbidden) expect(json).not.toContain(f);
    }
  });
});

describe('opt-in command sharing (shareCommands)', () => {
  const bash = (command: string, hook = 'PreToolUse', tool = 'Bash') => ({
    session_id: SID,
    hook_event_name: hook,
    tool_name: tool,
    tool_input: { command },
  });

  it('sends nothing by default', () => {
    expect(sanitizePayload(bash('npm test'))?.tool_detail).toBeUndefined();
    expect(sanitizePayload(bash('npm test'), { shareFileNames: true })?.tool_detail).toBeUndefined();
  });

  it('sends only the first line, with an ellipsis when more lines follow', () => {
    expect(sanitizePayload(bash('npm test'), { shareCommands: true })?.tool_detail).toEqual({ command: 'npm test' });
    expect(sanitizePayload(bash('cat <<EOF\nline2\nEOF'), { shareCommands: true })?.tool_detail).toEqual({ command: 'cat <<EOF …' });
  });

  it('caps the length', () => {
    const d = sanitizePayload(bash(`echo ${'a'.repeat(300)}`), { shareCommands: true })?.tool_detail as { command: string };
    expect(Array.from(d.command).length).toBeLessThanOrEqual(160);
  });

  it('only for Bash/PowerShell on PreToolUse', () => {
    expect(sanitizePayload(bash('ls', 'PostToolUse'), { shareCommands: true })?.tool_detail).toBeUndefined();
    expect(sanitizePayload(bash('ls', 'PreToolUse', 'Read'), { shareCommands: true })?.tool_detail).toBeUndefined();
    expect(sanitizePayload(bash('dir', 'PreToolUse', 'PowerShell'), { shareCommands: true })?.tool_detail).toEqual({ command: 'dir' });
  });

  it.each([
    ['curl -H "Authorization: Bearer abc123def456ghi" https://x.io', 'abc123def456ghi'],
    ['API_KEY=supersecret npm test', 'supersecret'],
    ['git clone https://user:hunter2@github.com/a/b', 'hunter2'],
    ['mysql --password=hunter2 db', 'hunter2'],
    ['echo ghp_abcdefghijklmnopqrstuvwxyz0123456789', 'abcdefghijklmnopqrstuvwxyz0123456789'],
    ['curl -u bob:pass123 https://a', 'pass123'],
    ['aws s3 ls --profile x AKIAABCDEFGHIJKLMNOP', 'AKIAABCDEFGHIJKLMNOP'],
    ['curl -H "X-Api-Key: abc123xyz" https://a', 'abc123xyz'],
    ['curl -d \'{"password":"hunter2","user":"bob"}\' https://a', 'hunter2'],
    ['$env:API_TOKEN = "abc123xyz"; run', 'abc123xyz'],
    ['git clone https://token123abc@github.com/a/b', 'token123abc'],
    ['git clone https://:onlypass99@host/x', 'onlypass99'],
    ['curl -uuser:pass4567 https://a', 'pass4567'],
    ['mysql -u root -phunter2 db', 'hunter2'],
    ['mysql -u root -p hunter2 db', 'hunter2'],
    ['sshpass -p hunter2 ssh h', 'hunter2'],
    ['curl -H "Authorization: Basic dXNlcjpwYXNz" https://a', 'dXNlcjpwYXNz'],
    ['psql --password hunter2 db', 'hunter2'],
    ['curl -H "Cookie: session=abc123xyz; other=zzz999qq" https://a', 'abc123xyz'],
    ['curl -H "Cookie: session=abc123xyz; other=zzz999qq" https://a', 'zzz999qq'],
    ['curl -d "{\\"password\\":\\"hunter2\\"}" https://a', 'hunter2'],
    ['mysql -p firstsecret --foo -p secondsecret db', 'firstsecret'],
    ['mysql -p firstsecret --foo -p secondsecret db', 'secondsecret'],
    ['redis-cli -asecret99x get k', 'secret99x'],
    ['redis-cli -a secret99x get k', 'secret99x'],
    ['tool --token "my secret value" run', 'secret value'],
    ["sshpass -p 'a;bsecret9' ssh h", 'bsecret9'],
    ["mysql -p'a&bsecret8' db", 'bsecret8'],
    ['mysql -u root -p"x|ysecret7" db', 'ysecret7'],
    ['curl -d "{\\"cookie\\":\\"abc123xyz\\"}" https://a', 'abc123xyz'],
    ['curl -d "{\\"authorization\\":\\"Bearer tok12345678\\"}" https://a', 'tok12345678'],
    ['API_KEY="two words here" npm test', 'words here'],
  ])('masks secrets in %s', (cmd, secret) => {
    const json = JSON.stringify(sanitizePayload(bash(cmd), { shareCommands: true }));
    expect(json).not.toContain(secret);
    expect(json).toContain('***');
  });

  it('the service keeps the command on tool.start of Bash only', () => {
    const start = one({ session_id: SID, hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_detail: { command: 'npm test' } });
    expect(start.command).toBe('npm test');
    const read = one({ session_id: SID, hook_event_name: 'PreToolUse', tool_name: 'Read', tool_detail: { command: 'npm test' } });
    expect(read.command).toBeUndefined();
    const end = one({ session_id: SID, hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_detail: { command: 'npm test' } });
    expect(end.command).toBeUndefined();
  });

  it('a raw, unsanitized command posted directly is not read', () => {
    const ev = one({ session_id: SID, hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'echo TOPSECRET' } });
    expect(JSON.stringify(ev)).not.toContain('TOPSECRET');
  });

  it('the engine puts the command in the tool.start activity params only', () => {
    const engine = new OfficeEngine();
    const base = { provider: 'claude-code' as const, sessionId: SID, ts: NOW };
    engine.ingest({ ...base, kind: 'tool.start', toolName: 'Bash', command: 'npm test' });
    engine.ingest({ ...base, ts: NOW + 1, kind: 'tool.end', toolName: 'Bash', command: 'npm test' });
    const acts = engine.snapshot().activity.filter((a) => a.params?.tool === 'Bash');
    expect(acts.some((a) => a.params?.command === 'npm test')).toBe(true);
    expect(acts.filter((a) => a.kind === 'tool.end').every((a) => a.params?.command === undefined)).toBe(true);
  });
});

describe('shareCommands: "summary" (program and subcommand only)', () => {
  const sum = (command: string, tool = 'Bash', hook = 'PreToolUse') =>
    (sanitizePayload({ session_id: SID, hook_event_name: hook, tool_name: tool, tool_input: { command } }, { shareCommands: 'summary' })
      ?.tool_detail as { command?: string } | undefined)?.command;

  it.each([
    ['git commit -m "fix: secret text"', 'git commit …'],
    ['npm run test -- --watch', 'npm run test …'],
    ['npm test', 'npm test'],
    ['API_KEY=abc123xyz npm test', 'npm test'],
    ['sudo -u root docker compose up -d', 'docker compose up …'],
    ['cd /tmp/secretdir && rm -rf x', 'cd …'],
    ['./scripts/deploy.sh --token abc123xyz', 'deploy.sh …'],
    ['mytool supersecret123', 'mytool …'],
    ['/usr/local/bin/git status', 'git status'],
    ['ls', 'ls'],
    ['curl -H "Authorization: Bearer abc123xyz" https://a', 'curl …'],
    ['mysql -p hunter2 db', 'mysql …'],
    ['cat <<EOF\nsecret body', 'cat …'],
  ])('summarises %s', (cmd, expected) => {
    expect(sum(cmd)).toBe(expected);
  });

  it.each([
    ['git add secrets.env', 'git add …'],
    ['git checkout hunter2-branch', 'git checkout …'],
    ['git stash pop', 'git stash pop'],
    ['docker run myprivateimage', 'docker run …'],
    ['docker compose up -d', 'docker compose up …'],
    ['npm run deploy-prod', 'npm run …'],
    ['npm run test', 'npm run test'],
    ['node server.js', 'node …'],
    ['python3 app.py --key abc123xyz', 'python3 …'],
    ['make deploy', 'make …'],
    ['kubectl rollout status deploy/x', 'kubectl rollout status …'],
    ['toString', 'toString'],
    ['constructor foo', 'constructor …'],
    ['A=1 B=2 npm test', 'npm test'],
  ])('shows only known subcommands: %s', (cmd, expected) => {
    expect(sum(cmd)).toBe(expected);
  });

  it.each([
    ['sudo --user root ls', 'sudo …'],
    ['sudo -nu root ls', 'sudo …'],
    ['env -x ls', 'env …'],
    ['sudo -u root ls', 'ls'],
    ['sudo -u root docker compose up', 'docker compose up'],
    ['env -u HOME -C /tmp ls', 'ls'],
    ['nice -n 5 ls', 'ls'],
    ['time -o out.txt ls', 'ls'],
    ['exec -a myname ls', 'ls'],
  ])('looks through wrappers only for options it knows: %s', (cmd, expected) => {
    expect(sum(cmd)).toBe(expected);
  });

  it.each([
    ['DB_PASSWORD="correct horse battery staple" psql mydb'],
    ["TOKEN='abc def ghi' npm test"],
    ['X="a;b c" npm test'],
    ['sudo -p "my pass word" ls'],
    ['KEY=$(cat secret.txt) make deploy'],
    ['KEY=`cat secret.txt` make deploy'],
    ['KEY=a\\ b\\ c make deploy'],
  ])('fails closed when a skipped value holds quotes or escapes: %s', (cmd) => {
    expect(sum(cmd)).toBeUndefined();
  });

  it.each([
    ['TOKENS=(a hunter2secret c) ls'],
    ['"/path with spaces/tool" hunter2secret'],
    ['$env:X="a/b c" tool'],
    ['>out.txt ls'],
    ['2>/dev/null ls'],
    ['X={a,hunter2secret} ls'],
    ['(cd x && ls)'],
  ])('fails closed on shell syntax before the program: %s', (cmd) => {
    expect(sum(cmd)).toBeUndefined();
  });

  it.each([
    ['env -S mytool hunter2secret', 'env …'],
    ['env -S "mytool hunter2secret"', 'env …'],
    ['X+=a/b ls', 'ls'],
    ['X[0]=a ls', 'ls'],
    ['PATH=/usr/bin:$PATH ls', undefined],
  ])('handles assignments and env -S: %s', (cmd, expected) => {
    expect(sum(cmd)).toBe(expected);
  });

  it('never contains an argument, whatever the command', () => {
    const nasty = [
      'curl -u bob:pass123 https://x', 'echo ghp_abcdefghijklmnopqrstuvwxyz0123456789', 'git clone https://u:pw@host/r',
      "sshpass -p 'a;b' ssh h", 'export TOKEN=abc123xyz && npm test', 'mysql -pSECRETPW db',
    ];
    for (const c of nasty) {
      const out = sum(c) ?? '';
      expect(out).not.toMatch(/pass123|ghp_|pw@|a;b|abc123xyz|SECRETPW|bob|https?:/);
    }
  });

  it('omits commands whose first word is not a plain program name, and non-Bash tools', () => {
    expect(sum('"quoted" arg')).toBeUndefined();
    expect(sum('ls', 'Read')).toBeUndefined();
    expect(sum('ls', 'Bash', 'PostToolUse')).toBeUndefined();
  });

  it('true keeps the full masked line; false/unknown values send nothing', () => {
    const p = { session_id: SID, hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'npm test --silent' } };
    expect(sanitizePayload(p, { shareCommands: true })?.tool_detail).toEqual({ command: 'npm test --silent' });
    expect(sanitizePayload(p, { shareCommands: false })?.tool_detail).toBeUndefined();
  });
});
