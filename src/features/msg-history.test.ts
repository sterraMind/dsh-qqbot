/**
 * msg-history.test.ts — 多实例数据根隔离（2026-11-30 CodeRabbit #96 意见 4）
 *
 * 同进程多实例时，两个实例的同一条消息 id 会各自落一份下载链接文件；
 * 缓存键若只按消息 id 记，会把**别的实例**的文件路径回给当前实例。
 * 这里钉住：同一 (scope, peerId, 消息 id) 在两个不同数据根下，落盘路径必须各自归属自己的根。
 */
import { describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { initMsgHistory, exportLinksForMessage } from './msg-history.js';

function freshRoot(): string {
  return mkdtempSync(join(tmpdir(), 'msg-history-roots-'));
}

describe('exportLinksForMessage — 多实例数据根隔离', () => {
  it('两个实例的同一条消息各自落盘，路径不串', () => {
    const rootA = freshRoot();
    const rootB = freshRoot();
    initMsgHistory(rootA);
    initMsgHistory(rootB);
    const rec = { id: 'msg-1', t: Date.now(), n: '某人', x: '看这里 https://example.com/a' };

    const fa = exportLinksForMessage('group', 'p1', { ...rec }, rootA);
    const fb = exportLinksForMessage('group', 'p1', { ...rec }, rootB);

    expect(fa?.fp).toBeTruthy();
    expect(fb?.fp).toBeTruthy();
    // 旧实现：第二条会命中只按 id 的缓存，把 A 的路径回给 B → 串味
    expect(fb!.fp.startsWith(rootB)).toBe(true);
    expect(fb!.fp.startsWith(rootA)).toBe(false);
    expect(existsSync(fb!.fp)).toBe(true);
  });

  it('同根同 id 幂等：第二次返回同一路径', () => {
    const rootA = freshRoot();
    initMsgHistory(rootA);
    const rec = { id: 'msg-2', t: Date.now(), n: '某人', x: '链接 https://example.com/b' };
    const fa = exportLinksForMessage('group', 'p2', { ...rec }, rootA);
    const fa2 = exportLinksForMessage('group', 'p2', { ...rec }, rootA);
    expect(fa?.fp).toBeTruthy();
    expect(fa2?.fp).toBe(fa?.fp);
  });
});

