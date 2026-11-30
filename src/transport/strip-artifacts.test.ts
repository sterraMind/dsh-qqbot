import { describe, expect, it } from 'vitest';
import { stripInjectedTags, stripOutboundArtifacts } from './strip-artifacts.js';

const ON = { stripTimeHead: true, stripFacePlaceholder: true };

describe('stripOutboundArtifacts — 行首时间头（issue #72）', () => {
  it('删掉行首 [YYYY-MM-DD 周四 HH:MM]', () => {
    expect(stripOutboundArtifacts('[2026-11-19 周四 09:52]\n啊呜', ON)).toBe('啊呜');
  });

  it('删掉行首 [HH:MM] 短格式', () => {
    expect(stripOutboundArtifacts('[09:52]\n啊呜', ON)).toBe('啊呜');
  });

  it('多行里夹着的时间头也删（gm 逐行匹配）', () => {
    expect(stripOutboundArtifacts('[2026-11-19 周四 09:52]\n第一句\n[11:37]\n第二句', ON))
      .toBe('第一句\n第二句');
  });

  it('时间头后紧跟正文（同一行）不误伤正文', () => {
    expect(stripOutboundArtifacts('[09:52] 啊呜', ON)).toBe('啊呜');
  });

  it('不含 HH:MM 的方括号**不动**（正常引用）', () => {
    const s = '[2026-11-19 更新版已发] 看看这个';
    expect(stripOutboundArtifacts(s, ON)).toBe(s);
  });

  it('正文中间的时间样式文本不动（只删行首）', () => {
    const s = '我约了 09:52 的会';
    expect(stripOutboundArtifacts(s, ON)).toBe(s);
  });
});

describe('stripOutboundArtifacts — 【表情: XX】（issue #72）', () => {
  it('删掉中文冒号形态', () => {
    expect(stripOutboundArtifacts('哈哈哈【表情: 狂笑】', ON)).toBe('哈哈哈');
  });

  it('删掉全角冒号形态', () => {
    expect(stripOutboundArtifacts('嗯【表情：微笑】', ON)).toBe('嗯');
  });

  it('句中多处一起删', () => {
    expect(stripOutboundArtifacts('【表情: 微笑】你好【表情: 大哭】', ON)).toBe('你好');
  });

  it('超长内容不当占位符（防止误伤正常方括号）', () => {
    const s = '【表情: 这是一个特别长的描述超过了二十四个字所以不该被当成占位符】';
    expect(stripOutboundArtifacts(s, ON)).toBe(s);
  });
});

describe('stripInjectedTags — 注入/推理标签（2026-11-28）', () => {
  it('成对标签连内容一起吃掉', () => {
    expect(stripInjectedTags('前<thinking>悄悄想</thinking>后')).toBe('前后');
    expect(stripInjectedTags('<system-reminder>注入规则</system-reminder>正文')).toBe('正文');
  });

  it('落单标记只吃标记本身', () => {
    expect(stripInjectedTags('正文</thinking>后半')).toBe('正文后半');
    expect(stripInjectedTags('<system-reminder>正文')).toBe('正文');
  });

  it('正文里正常的尖括号不动', () => {
    const s = 'a<b 且 <3 还有 <div>标签</div>';
    expect(stripInjectedTags(s)).toBe(s);
  });

  it('[rf:短号] 只在 stripRefTag 时删（静态通道要靠它查台账）', () => {
    expect(stripInjectedTags('看这个[rf:a1b2]')).toBe('看这个[rf:a1b2]');
    expect(stripInjectedTags('看这个[rf:a1b2]', { stripRefTag: true })).toBe('看这个');
  });

  it('partialTail：流式途中的半个块从开标签起全丢', () => {
    expect(stripInjectedTags('正文<thinking>还没想完', { partialTail: true })).toBe('正文');
    // 不开 partialTail 时只吃标记，残留内容留着（静态全量不该这么用）
    expect(stripInjectedTags('正文<thinking>还没想完')).toBe('正文还没想完');
  });

  it('空输入不崩', () => {
    expect(stripInjectedTags('')).toBe('');
    expect(stripInjectedTags(null as unknown as string)).toBe('');
  });
});

describe('stripOutboundArtifacts — 注入标签默认清', () => {
  it('默认就清（不认识这个键时也清）', () => {
    expect(stripOutboundArtifacts('<thinking>x</thinking>啊呜', undefined)).toBe('啊呜');
  });

  it('配 stripInjectedTags=false 才留', () => {
    const s = '<thinking>x</thinking>啊呜';
    expect(stripOutboundArtifacts(s, { stripInjectedTags: false })).toBe(s);
  });
});

describe('stripOutboundArtifacts — 开关与边界', () => {
  it('两个开关都关 → 一个字都不动', () => {
    const s = '[2026-11-19 周四 09:52]\n啊呜【表情: 微笑】';
    expect(stripOutboundArtifacts(s, { stripTimeHead: false, stripFacePlaceholder: false })).toBe(s);
  });

  it('只关时间头 → 表情照样洗', () => {
    const s = '[09:52]\n啊呜【表情: 微笑】';
    expect(stripOutboundArtifacts(s, { stripTimeHead: false, stripFacePlaceholder: true }))
      .toBe('[09:52]\n啊呜');
  });

  it('配置缺省（undefined）→ **默认关**，一个字都不动（用户没勾就不洗）', () => {
    const s = '[09:52]\n啊呜【表情: 微笑】';
    expect(stripOutboundArtifacts(s, undefined)).toBe(s);
  });

  it('配置对象存在但字段没给 → 同样默认关', () => {
    const s = '[09:52]\n啊呜';
    expect(stripOutboundArtifacts(s, {})).toBe(s);
  });

  it('整条只剩时间头 → 返回空串（调用方据此跳过发送）', () => {
    expect(stripOutboundArtifacts('[2026-11-19 周四 09:52]', ON)).toBe('');
  });

  it('空输入不崩', () => {
    expect(stripOutboundArtifacts('', ON)).toBe('');
    expect(stripOutboundArtifacts(null as unknown as string, ON)).toBe('');
  });

  it('没改动时原样返回（不 trim 掉用户自己的首尾空格）', () => {
    const s = '  前后都有空格  ';
    expect(stripOutboundArtifacts(s, ON)).toBe(s);
  });
});

describe('时间上下文注入行（2026-11-30）', () => {
  const BLOCK = [
    'Time sampled while preparing turn 151, step 17: 2026-11-30T19:51:04+08:00[Asia/Shanghai]',
    'Browser time zone for this request: Asia/Shanghai. Interpret otherwise-unqualified dates and times in this zone.',
    'Elapsed since the preceding step context: 10m 52s.',
  ].join('\n');

  it('三行整块删掉，正文保留', () => {
    expect(stripInjectedTags(BLOCK + '\n正文一句')).toBe('正文一句');
  });

  it('三行在末尾（没有结尾换行）也删掉', () => {
    expect(stripInjectedTags('正文一句\n' + BLOCK)).toBe('正文一句');
  });

  it('只有第一行也删', () => {
    expect(stripInjectedTags('Time sampled while preparing turn 151, step 17: 2026-11-30T19:51:04+08:00[Asia/Shanghai]\n正文'))
      .toBe('正文');
  });

  it('句子中间提到这些词不会被误删（只删行首整行）', () => {
    const s = '他说 Time sampled while preparing turn 这种话不算注入';
    expect(stripInjectedTags(s)).toBe(s);
  });

  it('流式途中的半行（还没收全）也丢掉', () => {
    expect(stripInjectedTags('正文\nElapsed since the precedin', { partialTail: true })).toBe('正文');
  });

  it('流式没有半行时不动', () => {
    expect(stripInjectedTags('正文一句', { partialTail: true })).toBe('正文一句');
  });

  it('静态通道也清（默认开）', () => {
    expect(stripOutboundArtifacts(BLOCK + '\n啊呜', undefined)).toBe('啊呜');
  });

  it('配 stripInjectedTags=false 就不清（跟标签同一个开关）', () => {
    const s = BLOCK + '\n啊呜';
    expect(stripOutboundArtifacts(s, { stripInjectedTags: false })).toBe(s);
  });
});
