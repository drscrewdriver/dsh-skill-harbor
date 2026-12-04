/**
 * 零依赖 ZIP 读取器 —— 只做导入需要的部分。
 *
 * 不引 jszip/yauzl：导入路径是安全敏感面，第三方解析器的面比我们需要的宽得多
 * （支持加密、zip64、跨卷…）。这里只实现「中央目录 → 本地头 → deflate 解压」，
 * 遇到任何不认识的结构直接拒绝，而不是猜。
 *
 * 安全纪律（findings A5）：
 * - 符号链接**跳过而非跟随**
 * - 条目数 / 单文件字节 / 总解压字节 三道上限在解压**过程中**实时检查
 *   （不能先全部解压再数——那就已经被解压炸弹打穿了）
 */
import { inflateRawSync } from 'node:zlib'

const SIG_EOCD = 0x06054b50
const SIG_CENTRAL = 0x02014b50
const SIG_LOCAL = 0x04034b50

const METHOD_STORE = 0
const METHOD_DEFLATE = 8

/** ZIP 外部属性里的 Unix 文件类型位。 */
const S_IFMT = 0o170000
const S_IFLNK = 0o120000

export const IMPORT_LIMITS = Object.freeze({
  archiveBytes: 8 * 1024 * 1024,
  entries: 512,
  skillBytes: 256 * 1024,
  totalBytes: 16 * 1024 * 1024,
})

export class ZipError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}

/** 找 EOCD（从尾部往前扫，最多 64KB 注释）。 */
function findEocd(buffer) {
  const maxComment = 0xffff
  const start = Math.max(0, buffer.length - maxComment - 22)
  for (let i = buffer.length - 22; i >= start; i -= 1) {
    if (buffer.readUInt32LE(i) === SIG_EOCD) return i
  }
  return -1
}

/**
 * 读取 ZIP 的条目清单（不解压）。
 * @returns {Array<{name:string, method:number, compressedSize:number, uncompressedSize:number, localOffset:number, isSymlink:boolean}>}
 */
export function listEntries(buffer) {
  if (buffer.length > IMPORT_LIMITS.archiveBytes) {
    throw new ZipError('archive-too-large', `归档 ${buffer.length}B 超过上限 ${IMPORT_LIMITS.archiveBytes}B`)
  }

  const eocd = findEocd(buffer)
  if (eocd === -1) throw new ZipError('not-a-zip', '找不到 EOCD 签名')

  const entryCount = buffer.readUInt16LE(eocd + 10)
  const centralOffset = buffer.readUInt32LE(eocd + 16)

  if (entryCount > IMPORT_LIMITS.entries) {
    throw new ZipError('too-many-entries', `条目数 ${entryCount} 超过上限 ${IMPORT_LIMITS.entries}`)
  }
  if (centralOffset >= buffer.length) {
    throw new ZipError('bad-central-offset', '中央目录偏移越界')
  }

  const entries = []
  let cursor = centralOffset

  for (let i = 0; i < entryCount; i += 1) {
    if (cursor + 46 > buffer.length) throw new ZipError('truncated-central', '中央目录被截断')
    if (buffer.readUInt32LE(cursor) !== SIG_CENTRAL) {
      throw new ZipError('bad-central-signature', `第 ${i} 条中央目录签名不符`)
    }

    const flags = buffer.readUInt16LE(cursor + 8)
    const method = buffer.readUInt16LE(cursor + 10)
    const compressedSize = buffer.readUInt32LE(cursor + 20)
    const uncompressedSize = buffer.readUInt32LE(cursor + 24)
    const nameLen = buffer.readUInt16LE(cursor + 28)
    const extraLen = buffer.readUInt16LE(cursor + 30)
    const commentLen = buffer.readUInt16LE(cursor + 32)
    const externalAttr = buffer.readUInt32LE(cursor + 38)
    const localOffset = buffer.readUInt32LE(cursor + 42)

    if (cursor + 46 + nameLen > buffer.length) throw new ZipError('truncated-name', '条目名被截断')
    const name = buffer.toString('utf8', cursor + 46, cursor + 46 + nameLen)

    // 加密条目一律拒绝（我们不解密，也无法判断内容）
    if ((flags & 0x1) !== 0) throw new ZipError('encrypted-entry', `条目被加密：${name}`)

    const unixMode = (externalAttr >>> 16) & 0xffff
    const isSymlink = (unixMode & S_IFMT) === S_IFLNK

    entries.push({
      name,
      method,
      compressedSize,
      uncompressedSize,
      localOffset,
      isSymlink,
    })

    cursor += 46 + nameLen + extraLen + commentLen
  }

  return entries
}

/**
 * 解压单个条目。上限在解压时实时校验。
 * @returns {Buffer}
 */
export function readEntry(buffer, entry, limits = IMPORT_LIMITS) {
  if (entry.localOffset + 30 > buffer.length) {
    throw new ZipError('truncated-local', `本地头越界：${entry.name}`)
  }
  if (buffer.readUInt32LE(entry.localOffset) !== SIG_LOCAL) {
    throw new ZipError('bad-local-signature', `本地头签名不符：${entry.name}`)
  }

  const nameLen = buffer.readUInt16LE(entry.localOffset + 26)
  const extraLen = buffer.readUInt16LE(entry.localOffset + 28)
  const dataStart = entry.localOffset + 30 + nameLen + extraLen
  const dataEnd = dataStart + entry.compressedSize

  if (dataEnd > buffer.length) {
    throw new ZipError('truncated-data', `条目数据被截断：${entry.name}`)
  }

  // 声明解压尺寸就超限 → 提前拒绝（不等真解压）
  if (entry.uncompressedSize > limits.skillBytes) {
    throw new ZipError(
      'entry-too-large',
      `${entry.name} 声明 ${entry.uncompressedSize}B，超过单文件上限 ${limits.skillBytes}B`,
    )
  }

  const raw = buffer.subarray(dataStart, dataEnd)

  if (entry.method === METHOD_STORE) return Buffer.from(raw)
  if (entry.method !== METHOD_DEFLATE) {
    throw new ZipError('unsupported-method', `${entry.name} 使用不支持的压缩方法 ${entry.method}`)
  }

  // inflateRaw 带 maxOutputLength：解压炸弹在解压途中被打断，而不是先铺满内存
  try {
    return inflateRawSync(raw, { maxOutputLength: limits.skillBytes })
  } catch (error) {
    if (String(error?.code).includes('ERR_BUFFER_TOO_LARGE') || /maxOutputLength|too large/i.test(String(error?.message))) {
      throw new ZipError('entry-too-large', `${entry.name} 解压后超过单文件上限 ${limits.skillBytes}B`)
    }
    throw new ZipError('inflate-failed', `${entry.name} 解压失败：${error?.message ?? error}`)
  }
}

/**
 * 一次性解出全部非符号链接的文本条目，累计总字节上限。
 * @returns {{ files: Array<{name:string, content:string}>, skippedSymlinks: string[], totalBytes: number }}
 */
export function extractTextFiles(buffer, limits = IMPORT_LIMITS) {
  const entries = listEntries(buffer)
  const files = []
  const skippedSymlinks = []
  let totalBytes = 0

  for (const entry of entries) {
    if (entry.name.endsWith('/')) continue // 目录条目
    if (entry.isSymlink) {
      skippedSymlinks.push(entry.name)
      continue
    }

    const content = readEntry(buffer, entry, limits)
    totalBytes += content.length
    if (totalBytes > limits.totalBytes) {
      throw new ZipError(
        'total-too-large',
        `解压总字节 ${totalBytes}B 超过上限 ${limits.totalBytes}B`,
      )
    }
    files.push({ name: entry.name, content: content.toString('utf8') })
  }

  return { files, skippedSymlinks, totalBytes }
}

/** 从条目路径里剥掉公共顶层目录（很多仓库打的 zip 都有一层）。 */
export function stripCommonPrefix(paths) {
  if (paths.length === 0) return paths
  const parts = paths.map(p => p.split('/'))
  const first = parts[0][0]
  if (first === '' || first === undefined) return paths
  // 单条目且首段就是技能夹名（`x/SKILL.md`）：削掉会让 dirname('.') 当技能名，不削
  if (parts.length === 1 && parts[0].length === 2) return paths
  if (!parts.every(p => p.length > 1 && p[0] === first)) return paths
  return paths.map(p => p.split('/').slice(1).join('/'))
}
