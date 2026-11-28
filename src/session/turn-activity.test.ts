/**
 * turn-activity 单元测试（2026-11-29）。
 *
 * 背景：主人报「群聊 /new 之后提问不回复，dsh 没有开新会话」。
 * 根因链是 `record.turnActive` 只有 turn/end 会复位 —— 换代把 sessionId 换掉后
 * 旧档的 turn/end 再也对不上记录（被 route() 丢弃），标记永远为真，之后每条入站
 * 都被当插话 inject、永远不唤醒。这个模块就是那组标记的统一口径 + 超时自愈判定。
 */
import { describe, expect, it } from 'vitest';
import type { SessionRecord } from './types.js';
import { TURN_STALE_MS, markTurnActive, clearTurnActive, resetTurnState, isTurnStale } from './turn-activity.js';

function fakeRecord(patch: Partial<SessionRecord> = {}): SessionRecord {
  return {
    sessionKey: 'qqbot:app:group:peer',
    sessionId: 'sid-1',
    agent: {} as SessionRecord['agent'],
    handle: {} as SessionRecord['handle'],
    replyTarget: { scope: 'group', targetId: 'peer' },
    scope: 'group',
    peerId: 'peer',
    senderId: 'sender',
    lastActivity: 0,
    ...patch,
  };
}

describe('turn-activity — 回合标记口径', () => {
  it('markTurnActive 置位并记时间戳', () => {
    const rec = fakeRecord();
    markTurnActive(rec, 1000);
    expect(rec.turnActive).toBe(true);
    expect(rec.turnActiveAt).toBe(1000);
  });

  it('clearTurnActive 复位标记与时间戳', () => {
    const rec = fakeRecord({ turnActive: true, turnActiveAt: 1000 });
    clearTurnActive(rec);
    expect(rec.turnActive).toBe(false);
    expect(rec.turnActiveAt).toBeUndefined();
  });

  it('resetTurnState 把整组回合内字段清干净', () => {
    const rec = fakeRecord({
      turnActive: true,
      turnActiveAt: 1000,
      turnOrigin: 'qq',
      interjectLifted: true,
      interjectSeq: 3,
      turnStartAt: 900,
      replyTargetSnapshot: { scope: 'group', targetId: 'peer', msgId: 'm1', at: 900 },
    });
    resetTurnState(rec);
    expect(rec.turnActive).toBe(false);
    expect(rec.turnActiveAt).toBeUndefined();
    expect(rec.turnOrigin).toBeUndefined();
    expect(rec.interjectLifted).toBe(false);
    expect(rec.interjectSeq).toBe(0);
    expect(rec.turnStartAt).toBeUndefined();
    expect(rec.replyTargetSnapshot).toBeUndefined();
  });

  it('isTurnStale：超时才为真；未标时间戳的一律不算（不乱清老记录）', () => {
    const fresh = fakeRecord({ turnActive: true, turnActiveAt: 1000 });
    expect(isTurnStale(fresh, 1000 + TURN_STALE_MS, TURN_STALE_MS)).toBe(false);
    expect(isTurnStale(fresh, 1000 + TURN_STALE_MS + 1, TURN_STALE_MS)).toBe(true);
    expect(isTurnStale(fakeRecord({ turnActive: true }), 10 ** 12)).toBe(false);
    expect(isTurnStale(fakeRecord({ turnActive: false }), 10 ** 12)).toBe(false);
  });
});
