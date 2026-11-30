/**
 * 配置诊断日志。**每次插件启动（每个实例）调用一次即可**。
 *
 * @param opts.enabled - 总开关；不传 = 保持当前值（默认 false）
 * @param opts.maxBytes - 单文件上限字节数（默认 2 MB）
 * @param opts.home - 输出根目录（默认 `DSH_HOME` 或 `~/.dsh`）
 */
export declare function configureDiag(opts: {
    enabled?: boolean;
    maxBytes?: number;
    home?: string;
}): void;
/** 诊断日志现在是开着的吗？ */
export declare function diagEnabled(): boolean;
/** 某个诊断文件的绝对路径（**不看开关**，面板展示用） */
export declare function diagPathFor(name: string): string;
/**
 * 写一行诊断日志（**全插件唯一入口**）。
 *
 * - 开关关着 ⇒ 立刻返回，**零 I/O**。
 * - 写失败（磁盘满/被占用）⇒ 静默吞掉，**绝不抛**。
 *
 * @param name - 日志名（不含 `.log`），如 `qqbot-ext-diag` / `botplay-diag`
 * @param line - 内容（会自动补时间戳与换行）
 */
export declare function diagWrite(name: string, line: string): void;
/**
 * boot 类生命周期事件：**无条件落盘**（不看 enabled 开关，也不受 diagLog 配置控制）。
 *
 * —— 为什么单独开这条通道（2026-11-30 线上复盘）——
 * 事故形态：宿主重启后插件静默不加载，bot.start() 之后到 ready 之间就断了，
 * 报错只进宿主控制台；而 diagWrite 默认关 ⇒ 事后一页日志都没有，
 * 排查只能靠副作用文件（hello-hook.json / group-audit.jsonl 的 mtime）反推窗口。
 * features/channel-tools.ts:151-159 已经踩过同一个坑并留下结论：
 * 「无条件写，不走 diagWrite/diagLog 那套——默认关会让排查者误以为没跑，其实是没记」。
 * 本次 boot 诊断沿用该结论。
 *
 * 写入量受控：只由生命周期事件调用（宿主启动 → effect 装载 → bot.start() →
 * ready/resumed/error/exit，每次启动十余行），不随消息量增长；
 * 仍走同一套 2MB 轮转与 DSH_HOME 定位。
 */
export declare function bootTrace(name: string, line: string): void;
/** 诊断状态（面板/端点展示：开关、上限、各文件当前大小） */
export declare function diagStatus(): {
    enabled: boolean;
    maxBytes: number;
    root: string;
    files: Array<{
        name: string;
        path: string;
        bytes: number;
    }>;
};
/**
 * 给「排查完就删」的调用方一条清理捷径（只删我们自己的诊断日志）。
 * @param names - 要删的日志名（不含 `.log`）；不传 = 删 sizes 里已知的全部
 */
export declare function diagClean(names?: string[]): number;
//# sourceMappingURL=diag.d.ts.map