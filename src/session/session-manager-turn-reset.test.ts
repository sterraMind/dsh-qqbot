/**
 * 会话换代必须清回合状态（2026-11-29）。
 *
 * 主人报：群里 /new 之后提问不回复、DSH 侧看不到新回合。实测两个新档
 * （7045b4b1 / 36ff34cf）只有 agent/inbox/spliced 没有一条 turn/start ⇒ 消息被
 * `record.turnActive` 判成"回合中"走了 inject。根因是 fork 只换
 * sessionId/agent/handle，旧档卡在 true 的回合标记被新档继承。
 */
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it, vi } from 'vitest';
import { SessionManager } from './session-manager.js';
import type { DshAgentHandle, DshAgentRegistry } from './types.js';

it('startNewSession fork 后：回合标记与回合内字段全部复位，并通知换代订阅者', async () => {
  vi.useFakeTimers();
  mkdirSync('.tmp', { recursive: true });
  const root = mkdtempSync(resolve('.tmp/session-manager-turn-reset-'));
  const attachSession = vi.fn(async (_sessionId: string) => {});
  const createWorkspace = vi.fn(async (_cwd: string) => ({ attachSession }));
  const fork = vi.fn(() => ({ events: [{ type: 'user/message' }] }));
  const ctx = {
    get: (name: string) => {
      if (name === 'workspaceRegistry') return { create: createWorkspace };
      if (name === 'sessions') return { fork };
      return undefined;
    },
  };
  const handles: DshAgentHandle[] = [];
  const agents: DshAgentRegistry = {
    get: () => undefined,
    resume: async () => { throw new Error('No stored session'); },
    create: vi.fn(async ({ sessionId }) => {
      const handle: DshAgentHandle = {
        agent: {
          id: sessionId, ctx: ctx as DshAgentHandle['agent']['ctx'],
          session: { id: sessionId }, cancel: vi.fn(), followup: vi.fn(), inject: vi.fn(),
          whenIdle: async () => {},
        },
        dispose: vi.fn(async () => {}),
      };
      handles.push(handle);
      return handle;
    }),
  };
  const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() };
  type Args = ConstructorParameters<typeof SessionManager>;
  const manager = new SessionManager(ctx as Args[0], agents, {
    appId: 'test', cwd: root, dataRoot: root, sessionIdleTimeout: 0,
    provider: 'test', model: 'initial',
  } as Args[2], logger);
  try {
    const record = await manager.getOrCreate('group', 'peer', 'sender', {
      scope: 'group', targetId: 'peer',
    });
    await vi.advanceTimersByTimeAsync(0);
    const parentId = record.sessionId;

    // 造出"回合卡死"的现场：标记为真、时间戳很旧、还带一堆回合内残留
    record.turnActive = true;
    record.turnActiveAt = Date.now();
    record.turnOrigin = 'qq';
    record.interjectSeq = 2;
    record.interjectLifted = true;
    record.turnStartAt = Date.now() - 1000;
    record.replyTargetSnapshot = { scope: 'group', targetId: 'peer', msgId: 'm-old', at: Date.now() };

    const replaced = vi.fn();
    manager.onSessionReplaced(replaced);

    expect(await manager.startNewSession('group', 'peer')).toBe('forked');
    await vi.advanceTimersByTimeAsync(0);

    expect(record.sessionId).not.toBe(parentId);
    // 核心断言：新档不许继承旧档的回合标记
    expect(record.turnActive).toBe(false);
    expect(record.turnActiveAt).toBeUndefined();
    expect(record.turnOrigin).toBeUndefined();
    expect(record.interjectSeq).toBe(0);
    expect(record.interjectLifted).toBe(false);
    expect(record.turnStartAt).toBeUndefined();
    expect(record.replyTargetSnapshot).toBeUndefined();
    // 换代订阅者收到旧 sessionId（出站路由器靠它关掉旧档那条流）
    expect(replaced).toHaveBeenCalledExactlyOnceWith(parentId, record);
    // 旧档那个卡住的回合被要求停下
    expect(handles[0]!.agent.cancel).toHaveBeenCalled();
  } finally {
    await manager.disposeAll();
    vi.clearAllTimers();
    vi.useRealTimers();
    rmSync(root, { recursive: true, force: true });
  }
});

it('healStuckTurn：只有超过 TURN_STALE_MS 没有进展才复位', async () => {
  vi.useFakeTimers();
  mkdirSync('.tmp', { recursive: true });
  const root = mkdtempSync(resolve('.tmp/session-manager-heal-'));
  const ctx = { get: () => undefined };
  const agents: DshAgentRegistry = {
    get: () => undefined,
    resume: async () => { throw new Error('No stored session'); },
    create: vi.fn(async ({ sessionId }) => ({
      agent: {
        id: sessionId, ctx: ctx as DshAgentHandle['agent']['ctx'], session: { id: sessionId },
        cancel: vi.fn(), followup: vi.fn(), inject: vi.fn(), whenIdle: async () => {},
      },
      dispose: vi.fn(async () => {}),
    })),
  };
  const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() };
  type Args = ConstructorParameters<typeof SessionManager>;
  const manager = new SessionManager(ctx as Args[0], agents, {
    appId: 'test', cwd: root, dataRoot: root, sessionIdleTimeout: 0,
    provider: 'test', model: 'initial',
  } as Args[2], logger);
  try {
    const record = await manager.getOrCreate('group', 'peer', 'sender', {
      scope: 'group', targetId: 'peer',
    });
    record.turnActive = true;
    record.turnActiveAt = Date.now();
    // 刚开始 → 不算卡死
    expect(manager.healStuckTurn(record, 'test')).toBe(false);
    expect(record.turnActive).toBe(true);
    // 把时间戳往回调 10 分钟 → 判定卡死并复位
    record.turnActiveAt = Date.now() - 10 * 60_000;
    expect(manager.healStuckTurn(record, 'test')).toBe(true);
    expect(record.turnActive).toBe(false);
    expect(logger.warn).toHaveBeenCalled();
  } finally {
    await manager.disposeAll();
    vi.clearAllTimers();
    vi.useRealTimers();
    rmSync(root, { recursive: true, force: true });
  }
});
