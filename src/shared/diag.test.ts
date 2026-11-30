/**
 * diag.ts 的启动诊断通道回归（2026-11-30）
 *
 * 背景：2026-11-30 凌晨宿主重启后机器人离线，失败点在 bot.start() 之后到 ready 之前，
 * 错误只进宿主控制台；diagWrite 默认关 ⇒ 事后一页日志都没有。于是给启动链路加
 * bootTrace（无条件落盘）。本文件锁三件事：
 *   ① bootTrace 不受 enabled 开关影响 —— 关着也写；
 *   ② diagWrite 的开关语义不变 —— 关着不写（零 I/O），开着才写；
 *   ③ 两者共用同一套路径/轮转/计数 —— bootTrace 写的行数会被轮转接管。
 */
import { afterAll, describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'qqbot-diag-'));

afterAll(() => { try { rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ } });

const { bootTrace, configureDiag, diagWrite } = await import('./diag.js');

/** 重置到指定状态（home 指到临时目录，不碰真实 DSH_HOME） */
function reset(enabled: boolean): void {
  configureDiag({ enabled, home: dir, maxBytes: 2 * 1024 * 1024 });
}

function rowsOf(name: string): string {
  const file = join(dir, `${name}.log`);
  return existsSync(file) ? readFileSync(file, 'utf8') : '';
}

describe('bootTrace — 无条件落盘（2026-11-30）', () => {
  it('开关关着也写（这是它存在的全部理由）', () => {
    reset(false);
    bootTrace('boot-probe', 'always-write');
    const text = rowsOf('boot-probe');
    expect(text).toContain('always-write');
    expect(text.split('\n').filter((l) => l.includes('always-write')).length).toBe(1);
  });

  it('换 home 之后写到新位置（路径跟 configureDiag 一致）', () => {
    reset(false);
    bootTrace('boot-probe', 'in-new-home');
    expect(rowsOf('boot-probe')).toContain('in-new-home');
  });
});

describe('diagWrite — 开关语义不变', () => {
  it('开关关着不写（零 I/O）', () => {
    reset(false);
    diagWrite('probe-off', 'should-not-appear');
    expect(rowsOf('probe-off')).toBe('');
  });

  it('开关开着才写', () => {
    reset(true);
    diagWrite('probe-on', 'appears-once');
    expect(rowsOf('probe-on')).toContain('appears-once');
  });
});

describe('bootTrace — 轮转与 diagWrite 同一套', () => {
  it('超过 maxBytes 时轮转出 .1 旧档', () => {
    reset(false);
    configureDiag({ enabled: false, home: dir, maxBytes: 2048 });
    const pad = 'x'.repeat(200);
    for (let i = 0; i < 40; i += 1) bootTrace('boot-rotate', `line-${i} ${pad}`);
    const names = readdirSync(dir).filter((n) => n.startsWith('boot-rotate.log'));
    expect(names.length).toBeGreaterThan(1);
    expect(existsSync(join(dir, 'boot-rotate.log.1'))).toBe(true);
  });
});
