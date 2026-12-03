/**
 * 诊断落盘 —— 排查「设置卡不出现」这类只发生在浏览器侧的故障。
 *
 * 宿主只在**崩溃时**才把 renderer console 抓进 crash log，正常运行时
 * console.info/warn 无处可查。client 半因此无法自证「slot 到底注册没有」。
 * 这里给 client 一个上报通道：POST /diag 落一行 JSONL 到
 * `$DSH_HOME/skill-harbor/diag.jsonl`，重启后 host 侧可直接读文件。
 *
 * 只在诊断版启用：正常路径不受影响（没人上报就不写文件）。
 */
import { mkdirSync, appendFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

/** 诊断文件路径（与 settings.json 同一个 base 目录）。 */
export function diagFile(config) {
  const base = config.dshHome ?? join(process.env.USERPROFILE ?? process.env.HOME ?? '.', '.dsh')
  return join(base, 'skill-harbor', 'diag.jsonl')
}

/** 追加一条诊断记录；失败不抛（诊断绝不能影响主功能）。 */
export function appendDiag(config, record) {
  try {
    const file = diagFile(config)
    mkdirSync(dirname(file), { recursive: true })
    appendFileSync(file, JSON.stringify({ at: new Date().toISOString(), ...record }) + '\n', 'utf8')
    return true
  } catch {
    return false
  }
}
