/**
 * 回复闸门的「正向回复意图」判定（channel-tools 与 outbound 共用一份，防两边判定不同步）。
 *
 * 2026-11-30（CodeRabbit #96 意见 8）：旧正则 `/需要回复|要回复|该回|回复一下|回一下|回答|必须回|得回|需要回/`
 * 会把「未@我，不需要回复」「已经有群友回答了」也判成"模型其实想回复"，从而把 reply:false 放行
 * （该静默时没静默）/ outbound 不设 gateSilenced。
 * 做法：先把否定/已处理的说法整段剔掉，再判正向关键词。
 */
/**
 * reason 是否表达"这一轮该回复"的正向意图（与 reply:false 自相矛盾时才为 true）。
 * 否定理由、以及"已经有人回答了"这类已处理理由都不算正向意图。
 */
export declare function looksLikeForwardReplyIntent(reason: string): boolean;
//# sourceMappingURL=gate-intent.d.ts.map