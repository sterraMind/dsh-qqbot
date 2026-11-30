/**
 * gate-intent.test.ts — reply_gate 的矛盾判定（2026-11-30 CodeRabbit #96 意见 8）
 *
 * 旧正则会把「未@我，不需要回复」「已经有群友回答了」这类**否定/已处理**理由也判成
 * 「模型其实想回复」，于是该静默的时候反而不静默（channel-tools）/ 不设 gateSilenced（outbound）。
 * 这里只钉住判定本身，通道侧行为已有 gate-silence.test.ts 覆盖。
 */
import { describe, expect, it } from 'vitest';
import { looksLikeForwardReplyIntent } from './gate-intent.js';

describe('looksLikeForwardReplyIntent — 认出真正想回复', () => {
  it('用户直接@我提问，需要回复', () => {
    expect(looksLikeForwardReplyIntent('用户直接@我提问，需要回复')).toBe(true);
  });
  it('被@了，该回', () => {
    expect(looksLikeForwardReplyIntent('被@了，该回')).toBe(true);
  });

  // ★ 否定理由：不是正向意图（曾因命中"需要回复"被误判为矛盾）
  it('未@我，不需要回复 → 不是正向意图', () => {
    expect(looksLikeForwardReplyIntent('未@我，不需要回复')).toBe(false);
  });
  it('不用回答 → 不是正向意图', () => {
    expect(looksLikeForwardReplyIntent('重口题材，不用回答')).toBe(false);
  });
  it('不想回复 → 不是正向意图', () => {
    expect(looksLikeForwardReplyIntent('纯表情包，不想回复')).toBe(false);
  });

  // ★ 已处理理由：别人已经回了，同样不是正向意图
  it('已经有群友回答了 → 不是正向意图', () => {
    expect(looksLikeForwardReplyIntent('已经有群友回答了')).toBe(false);
  });
  it('有人回复过了 → 不是正向意图', () => {
    expect(looksLikeForwardReplyIntent('有人回复过了')).toBe(false);
  });

  it('空串 / 空值 → 不是正向意图', () => {
    expect(looksLikeForwardReplyIntent('')).toBe(false);
  });
});

