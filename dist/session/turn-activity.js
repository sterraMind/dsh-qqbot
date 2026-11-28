/**
 * 回合多久没有任何出站进展就视为卡死（默认 5 分钟）。
 *
 * 取值依据：正常回合哪怕连着调十几个工具、跑长命令也在这个量级内；
 * 超过基本只有两种可能 —— 宿主没发 turn/end，或者回合本身崩在半路。
 * 宁可偶尔让两条消息挤进同一个回合，也不能让一条丢失的 turn/end 把会话永久堵死。
 * 可用环境变量 QQBOT_TURN_STALE_MS 覆盖（下限 60 秒）。
 */
export const TURN_STALE_MS = Math.max(60_000, Number(process.env.QQBOT_TURN_STALE_MS) || 5 * 60_000);
/** 置「回合进行中」，并记下这一次活跃的时刻（卡死判定用） */
export function markTurnActive(record, now = Date.now()) {
    record.turnActive = true;
    record.turnActiveAt = now;
}
/** 复位「回合进行中」标记与时间戳 */
export function clearTurnActive(record) {
    record.turnActive = false;
    record.turnActiveAt = undefined;
}
/**
 * 把一整组「回合内」状态清干净。
 *
 * fork 换代时必须调用：新档是全新的会话，不该继承旧档的回合标记、
 * 回合来源、回合起点、插话计数与引用目标快照。
 */
export function resetTurnState(record) {
    clearTurnActive(record);
    record.turnOrigin = undefined;
    record.interjectLifted = false;
    record.interjectSeq = 0;
    record.turnStartAt = undefined;
    record.replyTargetSnapshot = undefined;
}
/**
 * 标记为活跃、但已经超过 staleMs 没有任何进展 ⇒ 视为卡死。
 * 没有时间戳的（老记录 / 非入站路径置的位）不算卡死 —— 没有依据就不乱清。
 */
export function isTurnStale(record, now = Date.now(), staleMs = TURN_STALE_MS) {
    if (record.turnActive !== true)
        return false;
    const at = record.turnActiveAt;
    if (typeof at !== 'number')
        return false;
    return now - at > staleMs;
}
//# sourceMappingURL=turn-activity.js.map