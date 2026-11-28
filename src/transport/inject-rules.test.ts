import { describe, expect, it } from 'vitest';
import { applyInjectRules } from './inject-rules.js';
import type { InjectRuleConfig } from '../config.js';

const rule = (over: Partial<InjectRuleConfig> = {}): InjectRuleConfig => ({
  id: 'r1',
  enabled: true,
  conditions: { hasImage: false, hasLink: false, contentRegex: '', contentKeywords: [], matchScope: 'any' },
  prompt: '看图',
  ...over,
});

describe('applyInjectRules — 条件匹配同时看正文与 agentBody（2026-11-28）', () => {
  it('引用块只在 body 里 → 按正文匹配的规则也能命中', () => {
    const rules = [rule({ conditions: { ...rule().conditions, contentRegex: '📷 被引用的图片' } })];
    const body = '用户问这张图\n\n📷 被引用的图片: C:\\tmp\\a.jpg';
    const out = applyInjectRules(body, { content: '用户问这张图' }, rules);
    expect(out).toContain('[系统提示] 看图');
  });

  it('正文与 body 都没命中 → 不注入', () => {
    const rules = [rule({ conditions: { ...rule().conditions, contentRegex: '📷 被引用的图片' } })];
    const out = applyInjectRules('随便一句', { content: '随便一句' }, rules);
    expect(out).toBe('随便一句');
  });

  it('hasImage 规则仍只看附件（引用图不算自己发了图）', () => {
    const rules = [rule({ conditions: { ...rule().conditions, hasImage: true } })];
    const out = applyInjectRules('📷 被引用的图片: C:\\tmp\\a.jpg', { content: '' }, rules);
    expect(out).not.toContain('[系统提示]');
  });

  it('内置兜底提示不再指向不存在的工具名', () => {
    const out = applyInjectRules('看下我的图', { content: '看下我的图', attachments: [{ url: 'https://x/a.jpg', content_type: 'file' }] }, undefined);
    expect(out).toContain('read_image');
    expect(out).not.toContain('modlens_read_image');
    expect(out).not.toContain('analyze_image');
  });
});
