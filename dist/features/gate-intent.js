/**
 * 回复闸门的「正向回复意图」判定（channel-tools 与 outbound 共用一份，防两边判定不同步）。
 *
 * 2026-11-30（CodeRabbit #96 意见 8）：旧正则 `/需要回复|要回复|该回|回复一下|回一下|回答|必须回|得回|需要回/`
 * 会把「未@我，不需要回复」「已经有群友回答了」也判成"模型其实想回复"，从而把 reply:false 放行
 * （该静默时没静默）/ outbound 不设 gateSilenced。
 * 做法：先把否定/已处理的说法整段剔掉，再判正向关键词。
 */
/** 正向关键词（与旧版一致，保持既有"自相矛盾"拦截的覆盖面） */
const FORWARD_RE = /需要回复|要回复|该回|回复一下|回一下|回答|必须回|得回|需要回/u;
/** 否定说法：不回 / 不回复 / 不需要回复 / 不用回答 / 不要回 / 不该回 / 不想回 等 */
const NEGATIVE_RE = /不[需用必要想该]{0,2}回[复答]?/g;
/** 已处理说法：已经回答了 / 已经有群友回答了 / 有人回复了 / 别人回答过了 等 */
const HANDLED_RE = /(?:已经|已|有人|群友|别人|其他人|有群友).{0,4}(?:回答|回复)(?:了|过了)/g;
/**
 * reason 是否表达"这一轮该回复"的正向意图（与 reply:false 自相矛盾时才为 true）。
 * 否定理由、以及"已经有人回答了"这类已处理理由都不算正向意图。
 */
export function looksLikeForwardReplyIntent(reason) {
    if (!reason)
        return false;
    const cleaned = reason.replace(NEGATIVE_RE, '').replace(HANDLED_RE, '');
    return FORWARD_RE.test(cleaned);
}
//# sourceMappingURL=gate-intent.js.map