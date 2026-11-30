/**
 * image-aggregate.test.ts — 附件 id 台账按数据根隔离（2026-11-30 CodeRabbit #96 意见 2）
 *
 * 显式传了 dataRoot 却查不到该根的台账时，旧实现回退到 defaultRegistry（那是**别的实例**的台账）
 * → 会把隔壁实例的附件 id 当成自己的，登记/清理时也会写错文件。
 * 这里钉住：显式数据根只认自己那份台账，没登记过的数据根也不借用别人的。
 */
import { describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { initAggregateRegistry, noteOurAttachment, isOurAttachment } from './image-aggregate.js';

/** 建一个数据根（连 .qqbot 目录一起建，台账文件才有地方写） */
function freshRoot(): string {
  const root = mkdtempSync(join(tmpdir(), 'agg-ids-'));
  mkdirSync(join(root, '.qqbot'), { recursive: true });
  return root;
}

describe('附件 id 台账 — 显式数据根不借用别的实例', () => {
  it('未初始化过的数据根查附件 → 不命中别的实例登记的 id', () => {
    const a = freshRoot();
    const c = freshRoot(); // 从未 initAggregateRegistry
    initAggregateRegistry(a);
    noteOurAttachment('agg-1', a);
    expect(isOurAttachment('agg-1', a)).toBe(true);
    // 旧实现：registries 里没有 c → 回退 defaultRegistry(=a) → 会误判 true
    expect(isOurAttachment('agg-1', c)).toBe(false);
  });

  it('登记到未初始化过的数据根 → 写自己根下的台账文件', () => {
    const a = freshRoot();
    const c = freshRoot();
    initAggregateRegistry(a);
    noteOurAttachment('agg-2', c);
    expect(existsSync(join(c, '.qqbot', 'aggregate-ids.json'))).toBe(true);
    expect(isOurAttachment('agg-2', c)).toBe(true);
    expect(isOurAttachment('agg-2', a)).toBe(false);
  });

  it('没传数据根时仍按并集查（单实例旧约定不变）', () => {
    const a = freshRoot();
    const c = freshRoot();
    initAggregateRegistry(a);
    noteOurAttachment('agg-3', c);
    expect(isOurAttachment('agg-3')).toBe(true);
  });
});

