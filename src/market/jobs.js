/**
 * 长任务表（`0.9.0-rc.2`）——**内存态，不落盘**。
 *
 * 为什么只有远程 copy 安装建 job：本地操作（link / 目录删）毫秒级，同步返完就完，
 * 套一层轮询只会把「已完成的表格列名」变成断言的负担（drop spec 的 P0.5 改判同源）。
 * 远程安装要打好几次 raw 抓取，用户需要看见进度、也要能中途叫停。
 *
 * 取消语义（关键，别写成假回滚）：抓取阶段**之间**检查取消位。市场路径不用临时目录，
 * 正文全程在内存，命中取消时一个字节都没写 → 不需要清临时目录、不需要删台账，
 * 只需要如实返回 `canceled`。写完之后再谈取消就是另一回事（本版本不允许）。
 */
import { randomBytes } from 'node:crypto'

/** 终态 job 在表里留多久（面板据此还能回看一眼结果）。 */
export const JOB_RETAIN_MS = 10 * 60 * 1000
/** 同时在跑的上限：超了就拒建（不给「点十下装十份」的机会）。 */
export const JOB_MAX_ACTIVE = 8
export const JOB_STAGES = ['queued', 'fetch', 'audit', 'write', 'ledger', 'done']

const jobs = new Map()

/** 外部取消时抛的信号：调用方据此返回 409 `canceled`，不当成写失败。 */
export class JobCanceled extends Error {
  constructor(jobId) {
    super('job-canceled')
    this.name = 'JobCanceled'
    this.reason = 'canceled'
    this.jobId = jobId
  }
}

function brief(job) {
  return {
    id: job.id,
    kind: job.kind,
    label: job.label,
    sourceId: job.sourceId,
    name: job.name,
    state: job.state,
    stage: job.stage,
    progress: { ...job.progress },
    message: job.message,
    startedAt: job.startedAt,
    updatedAt: job.updatedAt,
    ...(job.result === undefined ? {} : { result: job.result }),
    ...(job.reason === undefined ? {} : { reason: job.reason }),
  }
}

/** 开一个 job；活动槽位满 → 返 null（调用方回 429 `too-many-jobs`）。 */
export function createJob({ kind, label = '', sourceId = null, name = null, total = 0 }) {
  pruneJobs()
  let active = 0
  for (const job of jobs.values()) {
    if (job.state === 'running') active += 1
  }
  if (active >= JOB_MAX_ACTIVE) return null
  const job = {
    id: `j-${randomBytes(5).toString('hex')}`,
    kind,
    label,
    sourceId,
    name,
    state: 'running',
    stage: 'queued',
    progress: { done: 0, total },
    message: '',
    startedAt: Date.now(),
    updatedAt: Date.now(),
    canceled: false,
  }
  jobs.set(job.id, job)
  return brief(job)
}

export function getJob(id) {
  const job = jobs.get(String(id ?? ''))
  return job === undefined ? null : brief(job)
}

/** 只回还在跑的 + 最近完成的（面板轮询用）。 */
export function listJobs() {
  return [...jobs.values()].sort((a, b) => b.startedAt - a.startedAt).map(brief)
}

/** 推进阶段与计数（不进终态）。 */
export function stageJob(id, patch = {}) {
  const job = jobs.get(String(id ?? ''))
  if (job === undefined) return null
  if (typeof patch.stage === 'string') job.stage = patch.stage
  if (Number.isFinite(patch.done)) job.progress.done = patch.done
  if (Number.isFinite(patch.total)) job.progress.total = patch.total
  if (typeof patch.message === 'string') job.message = patch.message
  job.updatedAt = Date.now()
  return brief(job)
}

/**
 * 收尾：`state` 取 done / failed / canceled。终态不可再改（重复调用直接返原状）。
 */
export function finishJob(id, { state = 'done', reason, message, result } = {}) {
  const job = jobs.get(String(id ?? ''))
  if (job === undefined) return null
  if (job.state !== 'running') return brief(job)
  job.state = state
  job.stage = state === 'done' ? 'done' : job.stage
  if (reason !== undefined) job.reason = reason
  if (typeof message === 'string') job.message = message
  if (result !== undefined) job.result = result
  job.updatedAt = Date.now()
  return brief(job)
}

/** 请求取消：只有还在跑的能取消，终态返 false（面板据此别显示「已取消」）。 */
export function requestCancel(id) {
  const job = jobs.get(String(id ?? ''))
  if (job === undefined || job.state !== 'running') return false
  job.canceled = true
  job.message = '已请求取消'
  job.updatedAt = Date.now()
  return true
}

export function isCanceled(id) {
  const job = jobs.get(String(id ?? ''))
  return job?.canceled === true
}

/** 抓取循环里调用：命中取消就抛，调用方不必层层判返回值。 */
export function throwIfCanceled(id) {
  if (isCanceled(id)) throw new JobCanceled(id)
}

/** 清掉过了保留期的终态 job（每次建新的顺手扫一遍，不养定时器）。 */
export function pruneJobs(now = Date.now()) {
  const removed = []
  for (const [id, job] of jobs) {
    if (job.state !== 'running' && now - job.updatedAt > JOB_RETAIN_MS) {
      removed.push(id)
      jobs.delete(id)
    }
  }
  return removed
}

/** 测试与宿主卸载用：清空整表。 */
export function resetJobs() {
  jobs.clear()
}

export function jobCount() {
  return jobs.size
}
