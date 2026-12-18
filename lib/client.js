/**
 * dsh-skill-harbor — client half（**构建产物，勿手改**）。
 *
 * 源在 src/client.js 与 src/client/*.js（ESM）。宿主把一批插件的源码拼进同一个
 * 无 type 的 <script>，顶层 import/export 会让整批解析失败，顶层 const 又会污染
 * 全局词法作用域 —— 所以这里内联成 IIFE，作用域全部收在里面。
 *
 * 改法：改 src/ 后跑 npm run build（scripts/build-client.mjs）。
 */
window.__ModuleLoader__.load({ id: 'dsh-skill-harbor', factory: (() => {
  return (require) => {
    var module = { exports: {} }
    var exports = module.exports
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })
    const React = require("react")

    // ===== src/client/react.js =====
    /**
     * 宿主共享模块表里的 React 单点。
     *
     * 每个内联模块都直接 `require('react')` 会产生多个同名 `const React`，
     * 内联后同处一个 IIFE 作用域 → 重复声明 SyntaxError。所以只在这里取一次，
     * 其余模块从本模块 import。
     *
     * 不得写进 `dsh.client.external`：`react` 是宿主共享模块表的静态项，
     * 声明成 external 会被判「自答自身依赖」而抛错（system.ts:563-575）。
     */



    // ===== src/client/locales.js =====
    /**
     * 10 语本地化字典。
     *
     * 约定（dsh-plugin-dev §5）：`zh` 键集是真理源，其余语言必须与它**编译期/运行期一致**。
     * 新增键时先加 zh，再补其余 9 语；顺序固定：zh en ja ko fr de it ru es pt。
     * pt 为巴西葡语（pt-BR）。
     */

    const zh = {
      panelTitle: '技能港湾',
      tabOverview: '总览',
      tabAudit: '审计',
      tabBudget: '预算',
      stateEditable: '可编辑',
      stateProviderFile: '配置文件',
      stateVirtual: '虚拟',
      stateEditableHint: '本面板扫到了 SKILL.md，可以编辑',
      stateProviderFileHint: '宿主报有指令文件，但本面板未扫到；该文件存在，但不可写入',
      stateVirtualHint: '宿主未报指令文件：确无本地文件',
      stateLinked: '链接',
      stateLinkedHint: '指向别处的链接（快捷方式）',
      actionDisableLink: '禁用链接',
      actionEnableLink: '恢复链接',
      linkDisableConfirm: '禁用这个链接？只改链接本身，不会动它指向的目录。',
      actionDeleteLink: '删除链接',
      linkDeleteConfirm: '删除这个链接？只移除链接本身，不会删除它指向的目录。',
      sourceProjectDsh: '项目 .dsh',
      sourceProjectAgents: '项目 .agents',
      sourceRuntime: '运行时',
      sourceCustom: '自定义目录',
      sourceUserDsh: '用户 .dsh',
      sourceUserAgents: '用户 .agents',
      sourceBundled: '内置',
      colName: '名称',
      colSource: '来源',
      colRank: '优先级',
      colState: '状态',
      colModel: '模型可见',
      colChars: '公告字符',
      colActions: '操作',
      actionEnable: '启用',
      actionDisable: '停用',
      actionEdit: '编辑',
      actionDelete: '删除',
      actionImport: '导入',
      shadowedBy: '被遮蔽',
      shadowedByHint: '同名技能被更高优先级的来源遮蔽，模型看不到这一条',
      duplicateGroup: '同名冲突',
      winner: '胜出',
      noSkills: '没有找到技能',
      loading: '加载中…',
      saveSuccess: '已保存',
      saveFailed: '保存失败',
      deleteConfirm: '确定删除这个技能？',
      deleteSuccess: '已删除',
      importTitle: '导入技能归档',
      importHint: '支持 .zip 归档；符号链接会被跳过',
      importSuccess: '导入完成',
      importBlocked: '导入被审计阻断',
      auditOk: '正常',
      auditWarn: '可疑',
      auditFail: '阻断',
      auditSkipped: '未判定',
      auditSkippedHint: '无法判定（不是异常），不计入统计',
      auditPassed: '审计通过',
      budgetTotal: '全部技能',
      budgetAnnounced: '模型可见',
      budgetSkipped: '已遮蔽/已停用',
      budgetOverLimit: '超限',
      settingsTitle: '技能港湾设置',
      settingsBudgetLimit: '单技能公告字符上限',
      settingsAnnounce: '向 systemPrompt 写技能公告',
      settingsAnnounceHint: '默认关闭；开启后公告不超过 200 字',
      settingsManagementOnly: '仅管理模式',
      settingsManagementOnlyHint: '开启后不注册 provider、不注册工具、不读取技能目录',
      errorUntrusted: '请求来源不可信',
      errorCsrf: '缺少安全头',
      errorMethod: '请求方法不被允许',
      errorPath: '路径不受信任',
      errorReadOnly: '该条目不可写',
      disabledSection: '禁用库',
      disabledUnknown: '来源未知',
      disabledOrphan: '断链',
      disabledModeLink: '链接',
      disabledModeCopy: '复制',
      actionRestore: '取消禁用',
      actionClearDisabled: '清理入口',
      clearDisabledConfirm: '永久删除禁用库里的这个条目？链接只摘入口不碰目标；复制目录会删除其内容。',
      dropTitle: '拖入技能地址',
      dropHint: '把 GitHub 链接 / 本地目录路径拖到这里，或粘贴后回车',
      dropPlaceholder: 'https://github.com/… 或本地目录路径',
      dropPreview: '解析',
      dropApply: '应用',
      dropCancel: '取消',
      dropTargetRoot: '目标根',
      dropModeLabel: '方式',
      dropModeLink: '链接',
      dropModeCopy: '复制',
      dropKindLabel: '来源',
      dropKindDir: '本地目录',
      dropKindUrl: '远程链接',
      dropKindArchive: '归档',
      dropPreviewNote: '该来源将按复制安装，内容在应用时审计',
      dropShadowed: '遮蔽/冲突',
      dropNoPath: '浏览器拿不到绝对路径，只能复制',
      dropLinkOnly: '此来源只能复制',
      dropAuditFail: '存在可疑项，确认仍要安装？',
      dropApplied: '已安装',
      dropNameConflict: '名称冲突或被遮蔽',
      dropNoSkillMd: 'File 树里没有找到 SKILL.md',
      dropMultiRoot: '请一次拖入单个文件夹或 zip',
      dropFileTooLarge: '文件过大或类型不支持（仅 zip）',
      /* market (0.9.0-rc.0) */
      tabMarket: '市场',
      tabVault: '统筹',
      vaultRefresh: '刷新矩阵',
      vaultSelectAll: '全选',
      vaultPreview: '预览收编',
      vaultApply: '应用到主库',
      vaultArm: '确认应用',
      vaultApplying: '执行中…',
      vaultRollback: '回滚本次',
      vaultSsot: '主库',
      vaultLoading: '加载中…',
      vaultEmpty: '没有可显示的技能行',
      vaultColSkill: '技能',
      vaultStateDirect: '直连',
      vaultStateShadow: '影子',
      vaultStateMissing: '缺失',
      vaultStateDangling: '悬空',
      vaultStateOccupied: '被占',
      vaultCopyOnly: '仅副本',
      vaultFormLink: '链接',
      vaultSwitch: '开关',
      vaultDshShadow: 'DSH 内被遮蔽',
      vaultForeign: '同名异源',
      vaultNotInSsot: '未入主库',
      vaultAdoptable: '可收编',
      vaultPolicyRank: '按优先级',
      vaultPolicyRename: '改名并存',
      vaultPolicySkip: '跳过败者',
      vaultPlanTitle: '收编计划',
      vaultMoves: '将移动',
      vaultConflicts: '需人工裁决',
      vaultSkipped: '已跳过',
      vaultShadows: '影子动作',
      vaultApplied: '收编完成',
      vaultRolledBack: '已回滚',
      vaultScopeUser: '用户级',
      vaultScopeProject: '项目级',
      vaultSource: '来源',
      vaultColumns: '列',
      marketSearch: '搜索技能名或描述',
      marketSourceAll: '全部来源',
      marketSource: '来源',
      marketRefresh: '刷新',
      marketEntries: '条目',
      marketCacheAge: '缓存',
      marketBuiltin: '内置',
      marketDeferred: '待扫',
      marketEmpty: '没有匹配的条目，或尚未添加仓库源',
      marketNameInvalid: '名称不合规',
      marketDetails: '详情',
      marketInstall: '安装',
      marketInstallSoon: '安装入口将在下个版本开放',
      /* market install (0.9.0-rc.1) */
      marketPreview: '安装预览',
      marketPreviewInstall: '预览安装',
      marketEmptyHint: '刷新目录，或在设置里添加一个仓库源后重试',
      marketAddSource: '添加源',
      marketRetry: '重试',
      marketTargetRoot: '目标根',
      marketWillWrite: '将写入',
      marketWarnings: '提示',
      marketConfirmArm: '审计有警告，再点一次确认',
      marketConfirmYes: '确认安装',
      marketConfirmNo: '取消',
      marketInstalled: '已安装',
      marketStale: '可更新',
      marketApplying: '安装中…',
      marketInstallDone: '安装完成',
      marketInstallFail: '安装被拒',
      /* market ops (0.9.0-rc.2) */
      marketInstalledTitle: '已安装',
      marketCheckUpdates: '检查更新',
      marketUpdating: '检查中…',
      marketNoInstalls: '还没有从市场安装的条目',
      marketUninstall: '卸载',
      marketUninstallArm: '再点一次确认卸载',
      marketUninstallYes: '确认卸载',
      marketUninstallDone: '已卸载',
      marketUninstallKept: '有文件未删（被改过）',
      marketJobRunning: '安装进行中',
      marketJobCancel: '取消安装',
      marketJobCanceled: '已取消，未写入',
      marketStaleTo: '可更新到',
      marketAll: '全部',
      marketRejected: '已拒绝',
      marketSortName: '按名称',
      marketSortSource: '按来源',
      marketSortAudit: '按审计',
      marketVerdictOk: '通过',
      marketVerdictWarn: '警告',
      marketVerdictFail: '未通过',
      marketVerdictUnknown: '待补全',
      marketPendingDescription: '说明待补全，正在重试获取…',
    }

    const en = {
      panelTitle: 'Skill Harbor',
      tabOverview: 'Overview',
      tabAudit: 'Audit',
      tabBudget: 'Budget',
      stateEditable: 'Editable',
      stateProviderFile: 'Provider file',
      stateVirtual: 'Virtual',
      stateEditableHint: 'This panel scanned a SKILL.md, so it can be edited',
      stateProviderFileHint: 'The host reports an instruction file this panel did not scan; it exists but is not writable',
      stateVirtualHint: 'The host reports no instruction file: there is genuinely no local file',
      stateLinked: 'Linked',
      stateLinkedHint: 'A link (shortcut) pointing elsewhere',
      actionDisableLink: 'Disable link',
      actionEnableLink: 'Restore link',
      linkDisableConfirm: 'Disable this link? Only the link is renamed; its target is left untouched.',
      actionDeleteLink: 'Delete link',
      linkDeleteConfirm: 'Delete this link? Only the link itself is removed; its target directory is not deleted.',
      sourceProjectDsh: 'Project .dsh',
      sourceProjectAgents: 'Project .agents',
      sourceRuntime: 'Runtime',
      sourceCustom: 'Custom dirs',
      sourceUserDsh: 'User .dsh',
      sourceUserAgents: 'User .agents',
      sourceBundled: 'Bundled',
      colName: 'Name',
      colSource: 'Source',
      colRank: 'Rank',
      colState: 'State',
      colModel: 'Model visible',
      colChars: 'Announcement chars',
      colActions: 'Actions',
      actionEnable: 'Enable',
      actionDisable: 'Disable',
      actionEdit: 'Edit',
      actionDelete: 'Delete',
      actionImport: 'Import',
      shadowedBy: 'Shadowed',
      shadowedByHint: 'A same-name skill from a stronger source shadows this one; the model never sees it',
      duplicateGroup: 'Name conflict',
      winner: 'Winner',
      noSkills: 'No skills found',
      loading: 'Loading…',
      saveSuccess: 'Saved',
      saveFailed: 'Save failed',
      deleteConfirm: 'Delete this skill?',
      deleteSuccess: 'Deleted',
      importTitle: 'Import skill archive',
      importHint: 'Accepts .zip archives; symbolic links are skipped',
      importSuccess: 'Import complete',
      importBlocked: 'Import blocked by audit',
      auditOk: 'OK',
      auditWarn: 'Suspicious',
      auditFail: 'Blocked',
      auditSkipped: 'Not judged',
      auditSkippedHint: 'Cannot judge (not an anomaly); excluded from totals',
      auditPassed: 'Audit passed',
      budgetTotal: 'All skills',
      budgetAnnounced: 'Model-visible',
      budgetSkipped: 'Shadowed / disabled',
      budgetOverLimit: 'Over limit',
      settingsTitle: 'Skill Harbor settings',
      settingsBudgetLimit: 'Announcement char limit per skill',
      settingsAnnounce: 'Write skill announcements to the system prompt',
      settingsAnnounceHint: 'Off by default; when on, announcements stay under 200 chars',
      settingsManagementOnly: 'Management only',
      settingsManagementOnlyHint: 'When on: no provider, no tools, no skill directory reads',
      errorUntrusted: 'Request origin is not trusted',
      errorCsrf: 'Missing security header',
      errorMethod: 'Method not allowed',
      errorPath: 'Untrusted path',
      errorReadOnly: 'This entry is not writable',
      disabledSection: 'Disabled',
      disabledUnknown: 'Unknown source',
      disabledOrphan: 'Broken link',
      disabledModeLink: 'Link',
      disabledModeCopy: 'Copy',
      actionRestore: 'Restore',
      actionClearDisabled: 'Purge entry',
      clearDisabledConfirm: 'Permanently remove this entry from the disabled library? A link only detaches the entry; a copied directory has its contents deleted.',
      dropTitle: 'Drop a skill address',
      dropHint: 'Drag a GitHub link / local folder path here, or paste and press Enter',
      dropPlaceholder: 'https://github.com/… or a local folder path',
      dropPreview: 'Parse',
      dropApply: 'Apply',
      dropCancel: 'Cancel',
      dropTargetRoot: 'Target root',
      dropModeLabel: 'Mode',
      dropModeLink: 'Link',
      dropModeCopy: 'Copy',
      dropKindLabel: 'Source',
      dropKindDir: 'Local folder',
      dropKindUrl: 'Remote link',
      dropKindArchive: 'Archive',
      dropPreviewNote: 'This source installs by copy; content is audited on apply',
      dropShadowed: 'Shadowed/conflict',
      dropNoPath: 'The browser cannot read an absolute path; copy only',
      dropLinkOnly: 'This source can only be copied',
      dropAuditFail: 'Suspicious items found; install anyway?',
      dropApplied: 'Installed',
      dropNameConflict: 'Name conflict or shadowed',
      dropNoSkillMd: 'No SKILL.md found in the file tree',
      dropMultiRoot: 'Drop a single folder or zip at a time',
      dropFileTooLarge: 'File too large or unsupported type (zip only)',
      /* market (0.9.0-rc.0) */
      tabMarket: 'Market',
      tabVault: 'Coordinate',
      vaultRefresh: 'refresh matrix',
      vaultSelectAll: 'select all',
      vaultPreview: 'preview adopt',
      vaultApply: 'apply to SSOT',
      vaultArm: 'confirm apply',
      vaultApplying: 'applying…',
      vaultRollback: 'rollback',
      vaultSsot: 'SSOT',
      vaultLoading: 'loading…',
      vaultEmpty: 'no rows to show',
      vaultColSkill: 'skill',
      vaultStateDirect: 'direct',
      vaultStateShadow: 'shadow',
      vaultStateMissing: 'missing',
      vaultStateDangling: 'dangling',
      vaultStateOccupied: 'occupied',
      vaultCopyOnly: 'copy-only',
      vaultFormLink: 'link',
      vaultSwitch: 'switch',
      vaultDshShadow: 'shadowed in DSH',
      vaultForeign: 'foreign',
      vaultNotInSsot: 'not in SSOT',
      vaultAdoptable: 'adoptable',
      vaultPolicyRank: 'by rank',
      vaultPolicyRename: 'rename & keep',
      vaultPolicySkip: 'skip losers',
      vaultPlanTitle: 'adopt plan',
      vaultMoves: 'moves',
      vaultConflicts: 'needs manual call',
      vaultSkipped: 'skipped',
      vaultShadows: 'shadows',
      vaultApplied: 'applied',
      vaultRolledBack: 'rolled back',
      vaultScopeUser: 'user',
      vaultScopeProject: 'project',
      vaultSource: 'source',
      vaultColumns: 'columns',
      marketSearch: 'Search skill name or description',
      marketSourceAll: 'All sources',
      marketSource: 'Source',
      marketRefresh: 'Refresh',
      marketEntries: 'Entries',
      marketCacheAge: 'Cache',
      marketBuiltin: 'builtin',
      marketDeferred: 'queued',
      marketEmpty: 'No matching entries, or no repository source added yet',
      marketNameInvalid: 'Invalid name',
      marketDetails: 'Details',
      marketInstall: 'Install',
      marketInstallSoon: 'Install opens in the next build',
      /* market install (0.9.0-rc.1) */
      marketPreview: 'Install preview',
      marketPreviewInstall: 'Preview install',
      marketEmptyHint: 'Refresh the catalog, or add a repository source in settings and try again',
      marketAddSource: 'Add source',
      marketRetry: 'Retry',
      marketTargetRoot: 'Target root',
      marketWillWrite: 'Will write',
      marketWarnings: 'Notes',
      marketConfirmArm: 'Audit has warnings — click again to confirm',
      marketConfirmYes: 'Confirm install',
      marketConfirmNo: 'Cancel',
      marketInstalled: 'Installed',
      marketStale: 'Update available',
      marketApplying: 'Installing…',
      marketInstallDone: 'Install complete',
      marketInstallFail: 'Install blocked',
      /* market ops (0.9.0-rc.2) */
      marketInstalledTitle: 'Installed',
      marketCheckUpdates: 'Check for updates',
      marketUpdating: 'Checking…',
      marketNoInstalls: 'Nothing installed from the market yet',
      marketUninstall: 'Uninstall',
      marketUninstallArm: 'Click again to confirm removal',
      marketUninstallYes: 'Confirm removal',
      marketUninstallDone: 'Removed',
      marketUninstallKept: 'Some files kept (edited)',
      marketJobRunning: 'Install in progress',
      marketJobCancel: 'Cancel install',
      marketJobCanceled: 'Canceled, nothing written',
      marketStaleTo: 'Update to',
      marketAll: 'All',
      marketRejected: 'Rejected',
      marketSortName: 'By name',
      marketSortSource: 'By source',
      marketSortAudit: 'By audit',
      marketVerdictOk: 'Passed',
      marketVerdictWarn: 'Warning',
      marketVerdictFail: 'Failed',
      marketVerdictUnknown: 'Pending',
      marketPendingDescription: 'Description pending — retrying…',
    }

    const ja = {
      panelTitle: 'スキルハーバー',
      tabOverview: '概要',
      tabAudit: '監査',
      tabBudget: '予算',
      stateEditable: '編集可能',
      stateProviderFile: 'プロバイダファイル',
      stateVirtual: '仮想',
      stateEditableHint: 'このパネルが SKILL.md を検出したため編集できます',
      stateProviderFileHint: 'ホストは指示ファイルを報告しましたが、このパネルでは未検出です。ファイルは存在しますが書き込みできません',
      stateVirtualHint: 'ホストは指示ファイルを報告していません。ローカルファイルは本当にありません',
      stateLinked: 'リンク',
      stateLinkedHint: '他所を指すリンク（ショートカット）',
      actionDisableLink: 'リンクを無効化',
      actionEnableLink: 'リンクを復元',
      linkDisableConfirm: 'このリンクを無効化しますか？リンクのみ名前を変更し、参照先は変更しません。',
      actionDeleteLink: 'リンクを削除',
      linkDeleteConfirm: 'このリンクを削除しますか？リンクのみ削除され、参照先ディレクトリはそのまま残ります。',
      sourceProjectDsh: 'プロジェクト .dsh',
      sourceProjectAgents: 'プロジェクト .agents',
      sourceRuntime: 'ランタイム',
      sourceCustom: 'カスタムディレクトリ',
      sourceUserDsh: 'ユーザー .dsh',
      sourceUserAgents: 'ユーザー .agents',
      sourceBundled: '同梱',
      colName: '名前',
      colSource: 'ソース',
      colRank: '優先度',
      colState: '状態',
      colModel: 'モデル可視',
      colChars: '告知文字数',
      colActions: '操作',
      actionEnable: '有効化',
      actionDisable: '無効化',
      actionEdit: '編集',
      actionDelete: '削除',
      actionImport: 'インポート',
      shadowedBy: '隠蔽',
      shadowedByHint: '同名スキルがより強いソースに隠蔽されており、モデルからは見えません',
      duplicateGroup: '名前の競合',
      winner: '勝者',
      noSkills: 'スキルが見つかりません',
      loading: '読み込み中…',
      saveSuccess: '保存しました',
      saveFailed: '保存に失敗しました',
      deleteConfirm: 'このスキルを削除しますか？',
      deleteSuccess: '削除しました',
      importTitle: 'スキルアーカイブをインポート',
      importHint: '.zip アーカイブに対応。シンボリックリンクはスキップされます',
      importSuccess: 'インポート完了',
      importBlocked: '監査によりインポートがブロックされました',
      auditOk: '正常',
      auditWarn: '要注意',
      auditFail: 'ブロック',
      auditSkipped: '未判定',
      auditSkippedHint: '判定できません（異常ではありません）。集計に含めません',
      auditPassed: '監査合格',
      budgetTotal: '全スキル',
      budgetAnnounced: 'モデル可視',
      budgetSkipped: '隠蔽 / 無効',
      budgetOverLimit: '上限超過',
      settingsTitle: 'スキルハーバー設定',
      settingsBudgetLimit: 'スキルあたりの告知文字数上限',
      settingsAnnounce: 'システムプロンプトにスキル告知を書き込む',
      settingsAnnounceHint: '既定はオフ。オンでも告知は 200 文字以内',
      settingsManagementOnly: '管理専用モード',
      settingsManagementOnlyHint: 'オンの場合：プロバイダ登録なし、ツール登録なし、スキルディレクトリ読み取りなし',
      errorUntrusted: 'リクエスト元が信頼されていません',
      errorCsrf: 'セキュリティヘッダーがありません',
      errorMethod: 'このメソッドは許可されていません',
      errorPath: '信頼されていないパスです',
      errorReadOnly: 'この項目は書き込みできません',
      disabledSection: '無効化ライブラリ',
      disabledUnknown: '由来不明',
      disabledOrphan: 'リンク切れ',
      disabledModeLink: 'リンク',
      disabledModeCopy: 'コピー',
      actionRestore: '復元',
      actionClearDisabled: '項目を消去',
      clearDisabledConfirm: '無効化ライブラリからこの項目を完全に削除しますか？リンクは項目の取り外しのみで参照先はそのまま、コピーしたディレクトリは内容が削除されます。',
      dropTitle: 'スキルアドレスをドロップ',
      dropHint: 'GitHub リンク / ローカルフォルダをここにドラッグ、または貼り付けて Enter',
      dropPlaceholder: 'https://github.com/… またはローカルパス',
      dropPreview: '解析',
      dropApply: '適用',
      dropCancel: 'キャンセル',
      dropTargetRoot: '対象ルート',
      dropModeLabel: '方式',
      dropModeLink: 'リンク',
      dropModeCopy: 'コピー',
      dropKindLabel: 'ソース',
      dropKindDir: 'ローカルフォルダ',
      dropKindUrl: 'リモートリンク',
      dropKindArchive: 'アーカイブ',
      dropPreviewNote: 'このソースはコピーで導入、内容は適用時に監査',
      dropShadowed: '隠蔽/競合',
      dropNoPath: 'ブラウザは絶対パスを取得できません。コピーのみ',
      dropLinkOnly: 'このソースはコピーのみ',
      dropAuditFail: '怪しい項目があります。導入しますか？',
      dropApplied: '導入しました',
      dropNameConflict: '名前競合または隠蔽',
      dropNoSkillMd: 'ファイルツリーに SKILL.md がありません',
      dropMultiRoot: 'フォルダまたは zip は一度に 1 件でお願いします',
      dropFileTooLarge: 'ファイルが大きすぎるか未対応です（zip のみ）',
      /* market (0.9.0-rc.0) */
      tabMarket: 'マーケット',
      tabVault: '統括',
      vaultRefresh: 'マトリクス更新',
      vaultSelectAll: 'すべて選択',
      vaultPreview: '取り込みプレビュー',
      vaultApply: 'SSOT へ適用',
      vaultArm: '適用を確定',
      vaultApplying: '実行中…',
      vaultRollback: 'ロールバック',
      vaultSsot: 'SSOT',
      vaultLoading: '読み込み中…',
      vaultEmpty: '表示できる行がありません',
      vaultColSkill: 'スキル',
      vaultStateDirect: '直結',
      vaultStateShadow: '影子',
      vaultStateMissing: '欠落',
      vaultStateDangling: '孤立',
      vaultStateOccupied: '占有',
      vaultCopyOnly: '複製のみ',
      vaultFormLink: 'リンク',
      vaultSwitch: 'スイッチ',
      vaultDshShadow: 'DSH 内で遮蔽',
      vaultForeign: '同名別物',
      vaultNotInSsot: 'SSOT 外',
      vaultAdoptable: '取り込み可',
      vaultPolicyRank: '優先度順',
      vaultPolicyRename: '改名して併存',
      vaultPolicySkip: '敗者をスキップ',
      vaultPlanTitle: '取り込み計画',
      vaultMoves: '移動',
      vaultConflicts: '手動判定が必要',
      vaultSkipped: 'スキップ済み',
      vaultShadows: '影子操作',
      vaultApplied: '取り込み完了',
      vaultRolledBack: 'ロールバック済み',
      vaultScopeUser: 'ユーザー',
      vaultScopeProject: 'プロジェクト',
      vaultSource: '由来',
      vaultColumns: '列',
      marketSearch: 'スキル名または説明を検索',
      marketSourceAll: 'すべてのソース',
      marketSource: 'ソース',
      marketRefresh: '更新',
      marketEntries: '件数',
      marketCacheAge: 'キャッシュ',
      marketBuiltin: '内蔵',
      marketDeferred: '未スキャン',
      marketEmpty: '一致する項目がありません（リポジトリソース未追加の可能性）',
      marketNameInvalid: '名前が不正',
      marketDetails: '詳細',
      marketInstall: 'インストール',
      marketInstallSoon: 'インストールは次のビルドで公開',
      /* market install (0.9.0-rc.1) */
      marketPreview: 'インストールプレビュー',
      marketPreviewInstall: 'インストールをプレビュー',
      marketEmptyHint: 'カタログを更新するか、設定でリポジトリソースを追加して再試行してください',
      marketAddSource: 'ソースを追加',
      marketRetry: '再試行',
      marketTargetRoot: '配置先',
      marketWillWrite: '書き込み対象',
      marketWarnings: '通知',
      marketConfirmArm: '監査に警告、もう一度クリックで確定',
      marketConfirmYes: 'インストール確定',
      marketConfirmNo: 'キャンセル',
      marketInstalled: 'インストール済み',
      marketStale: '更新可',
      marketApplying: 'インストール中…',
      marketInstallDone: 'インストール完了',
      marketInstallFail: 'インストール拒否',
      /* market ops (0.9.0-rc.2) */
      marketInstalledTitle: 'インストール済み',
      marketCheckUpdates: '更新を確認',
      marketUpdating: '確認中…',
      marketNoInstalls: '市場からインストール済みなし',
      marketUninstall: 'アンインストール',
      marketUninstallArm: 'もう一度クリックで削除確定',
      marketUninstallYes: '削除を確定',
      marketUninstallDone: '削除しました',
      marketUninstallKept: '一部のファイルは残りました（変更あり）',
      marketJobRunning: 'インストール実行中',
      marketJobCancel: 'インストールを中止',
      marketJobCanceled: '中止しました（書込なし）',
      marketStaleTo: '更新先',
      marketAll: 'すべて',
      marketRejected: '拒否',
      marketSortName: '名前順',
      marketSortSource: 'ソース順',
      marketSortAudit: '監査順',
      marketVerdictOk: '合格',
      marketVerdictWarn: '警告',
      marketVerdictFail: '不合格',
      marketVerdictUnknown: '取得待ち',
      marketPendingDescription: '説明を再取得中…',
    }

    const ko = {
      panelTitle: '스킬 하버',
      tabOverview: '개요',
      tabAudit: '감사',
      tabBudget: '예산',
      stateEditable: '편집 가능',
      stateProviderFile: '프로바이더 파일',
      stateVirtual: '가상',
      stateEditableHint: '이 패널이 SKILL.md를 찾았으므로 편집할 수 있습니다',
      stateProviderFileHint: '호스트는 지시 파일을 보고했지만 이 패널은 찾지 못했습니다. 파일은 존재하나 쓸 수 없습니다',
      stateVirtualHint: '호스트가 지시 파일을 보고하지 않았습니다. 로컬 파일이 실제로 없습니다',
      stateLinked: '링크',
      stateLinkedHint: '다른 곳을 가리키는 링크(바로가기)',
      actionDisableLink: '링크 비활성화',
      actionEnableLink: '링크 복원',
      linkDisableConfirm: '이 링크를 비활성화할까요? 링크만 이름이 바뀌고 대상은 그대로입니다.',
      actionDeleteLink: '링크 삭제',
      linkDeleteConfirm: '이 링크를 삭제할까요? 링크만 삭제되고 대상 디렉터리는 삭제되지 않습니다.',
      sourceProjectDsh: '프로젝트 .dsh',
      sourceProjectAgents: '프로젝트 .agents',
      sourceRuntime: '런타임',
      sourceCustom: '사용자 지정 디렉터리',
      sourceUserDsh: '사용자 .dsh',
      sourceUserAgents: '사용자 .agents',
      sourceBundled: '내장',
      colName: '이름',
      colSource: '출처',
      colRank: '우선순위',
      colState: '상태',
      colModel: '모델 노출',
      colChars: '공지 문자 수',
      colActions: '작업',
      actionEnable: '활성화',
      actionDisable: '비활성화',
      actionEdit: '편집',
      actionDelete: '삭제',
      actionImport: '가져오기',
      shadowedBy: '가려짐',
      shadowedByHint: '같은 이름의 스킬이 더 강한 출처에 가려져 모델이 볼 수 없습니다',
      duplicateGroup: '이름 충돌',
      winner: '우승',
      noSkills: '스킬을 찾을 수 없습니다',
      loading: '불러오는 중…',
      saveSuccess: '저장했습니다',
      saveFailed: '저장 실패',
      deleteConfirm: '이 스킬을 삭제할까요?',
      deleteSuccess: '삭제했습니다',
      importTitle: '스킬 아카이브 가져오기',
      importHint: '.zip 아카이브 지원. 심볼릭 링크는 건너뜁니다',
      importSuccess: '가져오기 완료',
      importBlocked: '감사에서 가져오기가 차단되었습니다',
      auditOk: '정상',
      auditWarn: '의심',
      auditFail: '차단',
      auditSkipped: '미판정',
      auditSkippedHint: '판정할 수 없음(이상 아님). 집계에서 제외됩니다',
      auditPassed: '감사 통과',
      budgetTotal: '전체 스킬',
      budgetAnnounced: '모델 노출',
      budgetSkipped: '가려짐 / 비활성',
      budgetOverLimit: '한도 초과',
      settingsTitle: '스킬 하버 설정',
      settingsBudgetLimit: '스킬당 공지 문자 한도',
      settingsAnnounce: '시스템 프롬프트에 스킬 공지 쓰기',
      settingsAnnounceHint: '기본값 꺼짐. 켜도 공지는 200자 이내',
      settingsManagementOnly: '관리 전용 모드',
      settingsManagementOnlyHint: '켜면: 프로바이더 등록 없음, 도구 등록 없음, 스킬 디렉터리 읽지 않음',
      errorUntrusted: '요청 출처를 신뢰할 수 없습니다',
      errorCsrf: '보안 헤더가 없습니다',
      errorMethod: '허용되지 않은 메서드입니다',
      errorPath: '신뢰할 수 없는 경로입니다',
      errorReadOnly: '이 항목은 쓸 수 없습니다',
      disabledSection: '비활성 저장소',
      disabledUnknown: '출처 불명',
      disabledOrphan: '끊긴 링크',
      disabledModeLink: '링크',
      disabledModeCopy: '복사',
      actionRestore: '복원',
      actionClearDisabled: '항목 삭제',
      clearDisabledConfirm: '비활성 저장소에서 이 항목을 영구 삭제할까요? 링크는 항목만 제거하고 대상은 그대로이며, 복사한 디렉터리는 내용이 삭제됩니다.',
      dropTitle: '스킬 주소 놓기',
      dropHint: 'GitHub 링크 / 로컬 폴더를 여기에 놓거나 붙여넣고 Enter',
      dropPlaceholder: 'https://github.com/… 또는 로컬 경로',
      dropPreview: '분석',
      dropApply: '적용',
      dropCancel: '취소',
      dropTargetRoot: '대상 루트',
      dropModeLabel: '방식',
      dropModeLink: '링크',
      dropModeCopy: '복사',
      dropKindLabel: '출처',
      dropKindDir: '로컬 폴더',
      dropKindUrl: '원격 링크',
      dropKindArchive: '아카이브',
      dropPreviewNote: '이 출처는 복사 설치되며 적용 시 감사됩니다',
      dropShadowed: '가림/충돌',
      dropNoPath: '브라우저는 절대 경로를 가져올 수 없습니다. 복사만',
      dropLinkOnly: '이 출처는 복사만 가능',
      dropAuditFail: '의심 항목이 있습니다. 설치할까요?',
      dropApplied: '설치됨',
      dropNameConflict: '이름 충돌 또는 가려짐',
      dropNoSkillMd: '파일 트리에 SKILL.md가 없습니다',
      dropMultiRoot: '폴더 또는 zip은 한 번에 하나씩 넣어 주세요',
      dropFileTooLarge: '파일이 너무 크거나 지원되지 않습니다(zip만)',
      /* market (0.9.0-rc.0) */
      tabMarket: '마켓',
      tabVault: '총괄',
      vaultRefresh: '매트릭스 새로고침',
      vaultSelectAll: '전체 선택',
      vaultPreview: '편입 미리보기',
      vaultApply: 'SSOT에 적용',
      vaultArm: '적용 확정',
      vaultApplying: '실행 중…',
      vaultRollback: '롤백',
      vaultSsot: 'SSOT',
      vaultLoading: '불러오는 중…',
      vaultEmpty: '표시할 행이 없습니다',
      vaultColSkill: '스킬',
      vaultStateDirect: '직접',
      vaultStateShadow: '섀도',
      vaultStateMissing: '없음',
      vaultStateDangling: '끊김',
      vaultStateOccupied: '점유',
      vaultCopyOnly: '복사만',
      vaultFormLink: '링크',
      vaultSwitch: '스위치',
      vaultDshShadow: 'DSH 내 가려짐',
      vaultForeign: '이름만 같음',
      vaultNotInSsot: 'SSOT 외부',
      vaultAdoptable: '편입 가능',
      vaultPolicyRank: '우선순위순',
      vaultPolicyRename: '이름 변경 병합',
      vaultPolicySkip: '패자 건너뛰기',
      vaultPlanTitle: '편입 계획',
      vaultMoves: '이동',
      vaultConflicts: '수동 판단 필요',
      vaultSkipped: '건너뜀',
      vaultShadows: '섀도 작업',
      vaultApplied: '편입 완료',
      vaultRolledBack: '롤백 완료',
      vaultScopeUser: '사용자',
      vaultScopeProject: '프로젝트',
      vaultSource: '출처',
      vaultColumns: '열',
      marketSearch: '스킬 이름 또는 설명 검색',
      marketSourceAll: '모든 소스',
      marketSource: '소스',
      marketRefresh: '새로 고침',
      marketEntries: '항목',
      marketCacheAge: '캐시',
      marketBuiltin: '내장',
      marketDeferred: '대기',
      marketEmpty: '일치하는 항목이 없거나 저장소 소스가 추가되지 않음',
      marketNameInvalid: '이름 규칙 위반',
      marketDetails: '세부 정보',
      marketInstall: '설치',
      marketInstallSoon: '설치는 다음 빌드에서 열립니다',
      /* market install (0.9.0-rc.1) */
      marketPreview: '설치 미리보기',
      marketPreviewInstall: '설치 미리 보기',
      marketEmptyHint: '카탈로그를 새로 고치거나 설정에서 저장소 원본을 추가한 뒤 다시 시도하세요',
      marketAddSource: '원본 추가',
      marketRetry: '다시 시도',
      marketTargetRoot: '대상 루트',
      marketWillWrite: '기록 대상',
      marketWarnings: '알림',
      marketConfirmArm: '감사 경고, 다시 클릭해 확인',
      marketConfirmYes: '설치 확인',
      marketConfirmNo: '취소',
      marketInstalled: '설치됨',
      marketStale: '업데이트 가능',
      marketApplying: '설치 중…',
      marketInstallDone: '설치 완료',
      marketInstallFail: '설치 차단',
      /* market ops (0.9.0-rc.2) */
      marketInstalledTitle: '설치됨',
      marketCheckUpdates: '업데이트 확인',
      marketUpdating: '확인 중…',
      marketNoInstalls: '시장 설치 항목 없음',
      marketUninstall: '제거',
      marketUninstallArm: '다시 클릭해 제거 확인',
      marketUninstallYes: '제거 확정',
      marketUninstallDone: '제거됨',
      marketUninstallKept: '일부 파일 유지됨(수정됨)',
      marketJobRunning: '설치 진행 중',
      marketJobCancel: '설치 취소',
      marketJobCanceled: '취소됨(기록 없음)',
      marketStaleTo: '업데이트 대상',
      marketAll: '전체',
      marketRejected: '거부됨',
      marketSortName: '이름순',
      marketSortSource: '출처순',
      marketSortAudit: '감사순',
      marketVerdictOk: '통과',
      marketVerdictWarn: '경고',
      marketVerdictFail: '실패',
      marketVerdictUnknown: '대기 중',
      marketPendingDescription: '설명을 다시 가져오는 중…',
    }

    const fr = {
      panelTitle: 'Skill Harbor',
      tabOverview: 'Aperçu',
      tabAudit: 'Audit',
      tabBudget: 'Budget',
      stateEditable: 'Modifiable',
      stateProviderFile: 'Fichier fournisseur',
      stateVirtual: 'Virtuel',
      stateEditableHint: 'Ce panneau a trouvé un SKILL.md : la modification est possible',
      stateProviderFileHint: "L'hôte signale un fichier d'instructions que ce panneau n'a pas trouvé ; il existe mais n'est pas inscriptible",
      stateVirtualHint: "L'hôte ne signale aucun fichier d'instructions : il n'y a réellement pas de fichier local",
      stateLinked: 'Lien',
      stateLinkedHint: 'Un lien (raccourci) pointant ailleurs',
      actionDisableLink: 'Désactiver le lien',
      actionEnableLink: 'Restaurer le lien',
      linkDisableConfirm: "Désactiver ce lien ? Seul le lien est renommé ; sa cible n'est pas touchée.",
      actionDeleteLink: 'Supprimer le lien',
      linkDeleteConfirm: "Supprimer ce lien ? Seul le lien est supprimé ; le répertoire visé reste intact.",
      sourceProjectDsh: 'Projet .dsh',
      sourceProjectAgents: 'Projet .agents',
      sourceRuntime: 'Exécution',
      sourceCustom: 'Répertoires personnalisés',
      sourceUserDsh: 'Utilisateur .dsh',
      sourceUserAgents: 'Utilisateur .agents',
      sourceBundled: 'Intégré',
      colName: 'Nom',
      colSource: 'Source',
      colRank: 'Priorité',
      colState: 'État',
      colModel: 'Visible au modèle',
      colChars: "Caractères d'annonce",
      colActions: 'Actions',
      actionEnable: 'Activer',
      actionDisable: 'Désactiver',
      actionEdit: 'Modifier',
      actionDelete: 'Supprimer',
      actionImport: 'Importer',
      shadowedBy: 'Masqué',
      shadowedByHint: 'Une compétence de même nom issue d’une source plus forte masque celle-ci ; le modèle ne la voit jamais',
      duplicateGroup: 'Conflit de nom',
      winner: 'Gagnant',
      noSkills: 'Aucune compétence trouvée',
      loading: 'Chargement…',
      saveSuccess: 'Enregistré',
      saveFailed: "Échec de l'enregistrement",
      deleteConfirm: 'Supprimer cette compétence ?',
      deleteSuccess: 'Supprimé',
      importTitle: "Importer une archive de compétences",
      importHint: 'Accepte les archives .zip ; les liens symboliques sont ignorés',
      importSuccess: 'Import terminé',
      importBlocked: "Import bloqué par l'audit",
      auditOk: 'OK',
      auditWarn: 'Suspect',
      auditFail: 'Bloqué',
      auditSkipped: 'Non évalué',
      auditSkippedHint: 'Impossible à évaluer (pas une anomalie) ; exclu des totaux',
      auditPassed: 'Audit réussi',
      budgetTotal: 'Toutes les compétences',
      budgetAnnounced: 'Visibles au modèle',
      budgetSkipped: 'Masquées / désactivées',
      budgetOverLimit: 'Au-delà de la limite',
      settingsTitle: 'Paramètres de Skill Harbor',
      settingsBudgetLimit: "Limite de caractères d'annonce par compétence",
      settingsAnnounce: "Écrire les annonces de compétences dans le prompt système",
      settingsAnnounceHint: 'Désactivé par défaut ; si activé, les annonces restent sous 200 caractères',
      settingsManagementOnly: 'Gestion seule',
      settingsManagementOnlyHint: 'Si activé : aucun fournisseur, aucun outil, aucune lecture des répertoires de compétences',
      errorUntrusted: "Origine de la requête non fiable",
      errorCsrf: 'En-tête de sécurité manquant',
      errorMethod: 'Méthode non autorisée',
      errorPath: 'Chemin non fiable',
      errorReadOnly: 'Cette entrée n’est pas inscriptible',
      disabledSection: 'Bibliothèque désactivée',
      disabledUnknown: 'Origine inconnue',
      disabledOrphan: 'Lien cassé',
      disabledModeLink: 'Lien',
      disabledModeCopy: 'Copie',
      actionRestore: 'Réactiver',
      actionClearDisabled: "Purger l'entrée",
      clearDisabledConfirm: "Supprimer définitivement cette entrée de la bibliothèque désactivée ? Un lien ne fait que détacher l'entrée ; un répertoire copié voit son contenu supprimé.",
      dropTitle: 'Déposer une adresse de compétence',
      dropHint: "Glissez un lien GitHub / dossier local ici, ou collez puis Entrée",
      dropPlaceholder: 'https://github.com/… ou un chemin local',
      dropPreview: 'Analyser',
      dropApply: 'Appliquer',
      dropCancel: 'Annuler',
      dropTargetRoot: 'Racine cible',
      dropModeLabel: 'Mode',
      dropModeLink: 'Lien',
      dropModeCopy: 'Copie',
      dropKindLabel: 'Source',
      dropKindDir: 'Dossier local',
      dropKindUrl: 'Lien distant',
      dropKindArchive: 'Archive',
      dropPreviewNote: "Cette source s'installe par copie ; contenu audité à l'application",
      dropShadowed: 'Masqué/conflit',
      dropNoPath: "Le navigateur ne peut pas lire de chemin absolu ; copie seulement",
      dropLinkOnly: 'Cette source ne peut être que copiée',
      dropAuditFail: 'Éléments suspects ; installer quand même ?',
      dropApplied: 'Installé',
      dropNameConflict: 'Conflit de nom ou masqué',
      dropNoSkillMd: 'Aucun SKILL.md dans l’arborescence',
      dropMultiRoot: 'Déposez un seul dossier ou zip à la fois',
      dropFileTooLarge: 'Fichier trop volumineux ou non pris en charge (zip uniquement)',
      /* market (0.9.0-rc.0) */
      tabMarket: 'Marché',
      tabVault: 'Coordination',
      vaultRefresh: 'actualiser la matrice',
      vaultSelectAll: 'tout sélectionner',
      vaultPreview: 'aperçu de l’import',
      vaultApply: 'appliquer au SSOT',
      vaultArm: 'confirmer l’application',
      vaultApplying: 'application…',
      vaultRollback: 'annuler',
      vaultSsot: 'SSOT',
      vaultLoading: 'chargement…',
      vaultEmpty: 'aucune ligne à afficher',
      vaultColSkill: 'compétence',
      vaultStateDirect: 'direct',
      vaultStateShadow: 'ombre',
      vaultStateMissing: 'manquant',
      vaultStateDangling: 'rompu',
      vaultStateOccupied: 'occupé',
      vaultCopyOnly: 'copie seule',
      vaultFormLink: 'lien',
      vaultSwitch: 'commutateur',
      vaultDshShadow: 'masqué dans DSH',
      vaultForeign: 'homonyme',
      vaultNotInSsot: 'hors SSOT',
      vaultAdoptable: 'importable',
      vaultPolicyRank: 'par priorité',
      vaultPolicyRename: 'renommer et garder',
      vaultPolicySkip: 'ignorer les perdants',
      vaultPlanTitle: 'plan d’import',
      vaultMoves: 'déplacements',
      vaultConflicts: 'arbitrage manuel',
      vaultSkipped: 'ignorés',
      vaultShadows: 'ombres',
      vaultApplied: 'importé',
      vaultRolledBack: 'annulé',
      vaultScopeUser: 'utilisateur',
      vaultScopeProject: 'projet',
      vaultSource: 'source',
      vaultColumns: 'colonnes',
      marketSearch: 'Rechercher un nom ou une description',
      marketSourceAll: 'Toutes les sources',
      marketSource: 'Source',
      marketRefresh: 'Actualiser',
      marketEntries: 'Entrées',
      marketCacheAge: 'Cache',
      marketBuiltin: 'intégré',
      marketDeferred: 'en attente',
      marketEmpty: 'Aucune entrée correspondante, ou aucune source ajoutée',
      marketNameInvalid: 'Nom invalide',
      marketDetails: 'Détails',
      marketInstall: 'Installer',
      marketInstallSoon: 'Installation disponible à la prochaine version',
      /* market install (0.9.0-rc.1) */
      marketPreview: 'Aperçu installation',
      marketPreviewInstall: 'Aperçu de l\'installation',
      marketEmptyHint: 'Actualisez le catalogue ou ajoutez une source de dépôt dans les paramètres, puis réessayez',
      marketAddSource: 'Ajouter une source',
      marketRetry: 'Réessayer',
      marketTargetRoot: 'Racine cible',
      marketWillWrite: 'Fichiers écrits',
      marketWarnings: 'Notes',
      marketConfirmArm: 'Audit avec risques, cliquer encore pour valider',
      marketConfirmYes: 'Confirmer',
      marketConfirmNo: 'Annuler',
      marketInstalled: 'Installé',
      marketStale: 'Mise à jour possible',
      marketApplying: 'Installation…',
      marketInstallDone: 'Installation terminée',
      marketInstallFail: 'Installation refusée',
      /* market ops (0.9.0-rc.2) */
      marketInstalledTitle: 'Installés',
      marketCheckUpdates: 'Rechercher des mises à jour',
      marketUpdating: 'Vérification…',
      marketNoInstalls: 'Aucune installation depuis le marché',
      marketUninstall: 'Désinstaller',
      marketUninstallArm: 'Cliquer encore pour retirer',
      marketUninstallYes: 'Confirmer le retrait',
      marketUninstallDone: 'Retiré',
      marketUninstallKept: 'Certains fichiers restent (modifiés)',
      marketJobRunning: 'Installation en cours',
      marketJobCancel: 'Arrêter installation',
      marketJobCanceled: 'Interrompu, aucune écriture',
      marketStaleTo: 'Mettre à jour vers',
      marketAll: 'Tous',
      marketRejected: 'Rejetés',
      marketSortName: 'Par nom',
      marketSortSource: 'Par source',
      marketSortAudit: 'Par audit',
      marketVerdictOk: 'Réussi',
      marketVerdictWarn: 'Avertissement',
      marketVerdictFail: 'Échoué',
      marketVerdictUnknown: 'En attente',
      marketPendingDescription: 'Description en attente — nouvelle tentative…',
    }

    const de = {
      panelTitle: 'Skill Harbor',
      tabOverview: 'Übersicht',
      tabAudit: 'Prüfung',
      tabBudget: 'Budget',
      stateEditable: 'Bearbeitbar',
      stateProviderFile: 'Provider-Datei',
      stateVirtual: 'Virtuell',
      stateEditableHint: 'Dieses Panel hat eine SKILL.md gefunden, daher bearbeitbar',
      stateProviderFileHint: 'Der Host meldet eine Anweisungsdatei, die dieses Panel nicht gefunden hat; sie existiert, ist aber nicht beschreibbar',
      stateVirtualHint: 'Der Host meldet keine Anweisungsdatei: es gibt wirklich keine lokale Datei',
      stateLinked: 'Verknüpfung',
      stateLinkedHint: 'Eine Verknüpfung (Shortcut) auf ein anderes Ziel',
      actionDisableLink: 'Verknüpfung deaktivieren',
      actionEnableLink: 'Verknüpfung wiederherstellen',
      linkDisableConfirm: 'Diese Verknüpfung deaktivieren? Nur die Verknüpfung wird umbenannt; das Ziel bleibt unberührt.',
      actionDeleteLink: 'Verknüpfung löschen',
      linkDeleteConfirm: 'Diese Verknüpfung löschen? Nur die Verknüpfung selbst wird entfernt; das Zielverzeichnis bleibt erhalten.',
      sourceProjectDsh: 'Projekt .dsh',
      sourceProjectAgents: 'Projekt .agents',
      sourceRuntime: 'Laufzeit',
      sourceCustom: 'Eigene Verzeichnisse',
      sourceUserDsh: 'Benutzer .dsh',
      sourceUserAgents: 'Benutzer .agents',
      sourceBundled: 'Mitgeliefert',
      colName: 'Name',
      colSource: 'Quelle',
      colRank: 'Priorität',
      colState: 'Status',
      colModel: 'Für Modell sichtbar',
      colChars: 'Ankündigungszeichen',
      colActions: 'Aktionen',
      actionEnable: 'Aktivieren',
      actionDisable: 'Deaktivieren',
      actionEdit: 'Bearbeiten',
      actionDelete: 'Löschen',
      actionImport: 'Importieren',
      shadowedBy: 'Verdeckt',
      shadowedByHint: 'Ein gleichnamiger Skill aus einer stärkeren Quelle verdeckt diesen; das Modell sieht ihn nie',
      duplicateGroup: 'Namenskonflikt',
      winner: 'Gewinner',
      noSkills: 'Keine Skills gefunden',
      loading: 'Wird geladen…',
      saveSuccess: 'Gespeichert',
      saveFailed: 'Speichern fehlgeschlagen',
      deleteConfirm: 'Diesen Skill löschen?',
      deleteSuccess: 'Gelöscht',
      importTitle: 'Skill-Archiv importieren',
      importHint: 'Unterstützt .zip-Archive; symbolische Links werden übersprungen',
      importSuccess: 'Import abgeschlossen',
      importBlocked: 'Import durch Prüfung blockiert',
      auditOk: 'OK',
      auditWarn: 'Verdächtig',
      auditFail: 'Blockiert',
      auditSkipped: 'Nicht bewertet',
      auditSkippedHint: 'Nicht bewertbar (keine Anomalie); zählt nicht in Summen',
      auditPassed: 'Prüfung bestanden',
      budgetTotal: 'Alle Skills',
      budgetAnnounced: 'Für Modell sichtbar',
      budgetSkipped: 'Verdeckt / deaktiviert',
      budgetOverLimit: 'Über Limit',
      settingsTitle: 'Skill-Harbor-Einstellungen',
      settingsBudgetLimit: 'Ankündigungszeichen pro Skill',
      settingsAnnounce: 'Skill-Ankündigungen in den System-Prompt schreiben',
      settingsAnnounceHint: 'Standardmäßig aus; wenn an, bleiben Ankündigungen unter 200 Zeichen',
      settingsManagementOnly: 'Nur Verwaltung',
      settingsManagementOnlyHint: 'Wenn an: kein Provider, keine Tools, kein Lesen der Skill-Verzeichnisse',
      errorUntrusted: 'Anfrageherkunft nicht vertrauenswürdig',
      errorCsrf: 'Sicherheits-Header fehlt',
      errorMethod: 'Methode nicht erlaubt',
      errorPath: 'Nicht vertrauenswürdiger Pfad',
      errorReadOnly: 'Dieser Eintrag ist nicht beschreibbar',
      disabledSection: 'Deaktivierte',
      disabledUnknown: 'Unbekannte Quelle',
      disabledOrphan: 'Defekter Link',
      disabledModeLink: 'Verknüpfung',
      disabledModeCopy: 'Kopie',
      actionRestore: 'Wiederherstellen',
      actionClearDisabled: 'Eintrag entfernen',
      clearDisabledConfirm: 'Diesen Eintrag endgültig aus der deaktivierten Bibliothek entfernen? Eine Verknüpfung wird nur abgehängt; ein kopiertes Verzeichnis wird samt Inhalt gelöscht.',
      dropTitle: 'Skill-Adresse ablegen',
      dropHint: 'GitHub-Link / lokalen Ordner hierher ziehen oder einfügen und Enter',
      dropPlaceholder: 'https://github.com/… oder lokaler Pfad',
      dropPreview: 'Analysieren',
      dropApply: 'Anwenden',
      dropCancel: 'Abbrechen',
      dropTargetRoot: 'Zielverzeichnis',
      dropModeLabel: 'Modus',
      dropModeLink: 'Verknüpfung',
      dropModeCopy: 'Kopie',
      dropKindLabel: 'Quelle',
      dropKindDir: 'Lokaler Ordner',
      dropKindUrl: 'Ferner Link',
      dropKindArchive: 'Archiv',
      dropPreviewNote: 'Diese Quelle wird kopiert installiert; Inhalt beim Anwenden geprüft',
      dropShadowed: 'Verdeckt/Konflikt',
      dropNoPath: 'Der Browser kann keinen absoluten Pfad lesen; nur Kopie',
      dropLinkOnly: 'Diese Quelle kann nur kopiert werden',
      dropAuditFail: 'Verdächtige Einträge; trotzdem installieren?',
      dropApplied: 'Installiert',
      dropNameConflict: 'Namenskonflikt oder verdeckt',
      dropNoSkillMd: 'Keine SKILL.md im Dateibaum gefunden',
      dropMultiRoot: 'Bitte nur einen Ordner oder ein Zip gleichzeitig ablegen',
      dropFileTooLarge: 'Datei zu groß oder Typ nicht unterstützt (nur Zip)',
      /* market (0.9.0-rc.0) */
      tabMarket: 'Markt',
      tabVault: 'Koordination',
      vaultRefresh: 'Matrix aktualisieren',
      vaultSelectAll: 'alle auswählen',
      vaultPreview: 'Übernahme prüfen',
      vaultApply: 'auf SSOT anwenden',
      vaultArm: 'Anwenden bestätigen',
      vaultApplying: 'läuft…',
      vaultRollback: 'zurückrollen',
      vaultSsot: 'SSOT',
      vaultLoading: 'lädt…',
      vaultEmpty: 'keine Zeilen vorhanden',
      vaultColSkill: 'Skill',
      vaultStateDirect: 'direkt',
      vaultStateShadow: 'Schatten',
      vaultStateMissing: 'fehlend',
      vaultStateDangling: 'ins Leere zeigend',
      vaultStateOccupied: 'belegt',
      vaultCopyOnly: 'nur Kopie',
      vaultFormLink: 'Link',
      vaultSwitch: 'Schalter',
      vaultDshShadow: 'in DSH überdeckt',
      vaultForeign: 'namensgleich',
      vaultNotInSsot: 'nicht im SSOT',
      vaultAdoptable: 'übernehmbar',
      vaultPolicyRank: 'nach Rang',
      vaultPolicyRename: 'umbenennen und behalten',
      vaultPolicySkip: 'Verlierer überspringen',
      vaultPlanTitle: 'Übernahmeplan',
      vaultMoves: 'Verschiebungen',
      vaultConflicts: 'manuell entscheiden',
      vaultSkipped: 'übersprungen',
      vaultShadows: 'Schattenaktionen',
      vaultApplied: 'übernommen',
      vaultRolledBack: 'zurückgerollt',
      vaultScopeUser: 'Benutzer',
      vaultScopeProject: 'Projekt',
      vaultSource: 'Herkunft',
      vaultColumns: 'Spalten',
      marketSearch: 'Skill-Name oder Beschreibung suchen',
      marketSourceAll: 'Alle Quellen',
      marketSource: 'Quelle',
      marketRefresh: 'Aktualisieren',
      marketEntries: 'Einträge',
      marketCacheAge: 'Cache',
      marketBuiltin: 'integriert',
      marketDeferred: 'ausstehend',
      marketEmpty: 'Keine Treffer — oder noch keine Quelle hinzugefügt',
      marketNameInvalid: 'Ungültiger Name',
      marketDetails: 'Details',
      marketInstall: 'Installieren',
      marketInstallSoon: 'Installation folgt im nächsten Build',
      /* market install (0.9.0-rc.1) */
      marketPreview: 'Installationsvorschau',
      marketPreviewInstall: 'Installation prüfen',
      marketEmptyHint: 'Katalog aktualisieren oder in den Einstellungen eine Repository-Quelle hinzufügen und erneut versuchen',
      marketAddSource: 'Quelle hinzufügen',
      marketRetry: 'Erneut versuchen',
      marketTargetRoot: 'Zielroot',
      marketWillWrite: 'Schreibt',
      marketWarnings: 'Hinweise',
      marketConfirmArm: 'Audit-Warnung — erneut klicken zum Bestätigen',
      marketConfirmYes: 'Installation bestätigen',
      marketConfirmNo: 'Abbrechen',
      marketInstalled: 'Installiert',
      marketStale: 'Update möglich',
      marketApplying: 'Installation läuft…',
      marketInstallDone: 'Installation fertig',
      marketInstallFail: 'Installation blockiert',
      /* market ops (0.9.0-rc.2) */
      marketInstalledTitle: 'Installiert',
      marketCheckUpdates: 'Nach Updates suchen',
      marketUpdating: 'Prüfung…',
      marketNoInstalls: 'Noch nichts aus dem Markt installiert',
      marketUninstall: 'Deinstallieren',
      marketUninstallArm: 'Erneut klicken zum Deinstallieren',
      marketUninstallYes: 'Deinstallation bestätigen',
      marketUninstallDone: 'Deinstalliert',
      marketUninstallKept: 'Einige Dateien bleiben (bearbeitet)',
      marketJobRunning: 'Installation läuft',
      marketJobCancel: 'Installation abbrechen',
      marketJobCanceled: 'Abgebrochen, nichts geschrieben',
      marketStaleTo: 'Aktualisieren auf',
      marketAll: 'Alle',
      marketRejected: 'Abgelehnt',
      marketSortName: 'Nach Name',
      marketSortSource: 'Nach Quelle',
      marketSortAudit: 'Nach Prüfung',
      marketVerdictOk: 'Bestanden',
      marketVerdictWarn: 'Warnung',
      marketVerdictFail: 'Fehlgeschlagen',
      marketVerdictUnknown: 'Ausstehend',
      marketPendingDescription: 'Beschreibung ausstehend — neuer Versuch…',
    }

    const it = {
      panelTitle: 'Skill Harbor',
      tabOverview: 'Panoramica',
      tabAudit: 'Audit',
      tabBudget: 'Budget',
      stateEditable: 'Modificabile',
      stateProviderFile: 'File del provider',
      stateVirtual: 'Virtuale',
      stateEditableHint: 'Questo pannello ha trovato una SKILL.md, quindi è modificabile',
      stateProviderFileHint: "L'host segnala un file di istruzioni che questo pannello non ha trovato; il file esiste ma non è scrivibile",
      stateVirtualHint: "L'host non segnala alcun file di istruzioni: non esiste davvero un file locale",
      stateLinked: 'Collegamento',
      stateLinkedHint: 'Un collegamento (scorciatoia) che punta altrove',
      actionDisableLink: 'Disabilita collegamento',
      actionEnableLink: 'Ripristina collegamento',
      linkDisableConfirm: 'Disabilitare questo collegamento? Viene rinominato solo il collegamento; la destinazione resta intatta.',
      actionDeleteLink: 'Elimina collegamento',
      linkDeleteConfirm: 'Eliminare questo collegamento? Viene rimosso solo il collegamento; la directory di destinazione resta intatta.',
      sourceProjectDsh: 'Progetto .dsh',
      sourceProjectAgents: 'Progetto .agents',
      sourceRuntime: 'Runtime',
      sourceCustom: 'Directory personalizzate',
      sourceUserDsh: 'Utente .dsh',
      sourceUserAgents: 'Utente .agents',
      sourceBundled: 'Integrato',
      colName: 'Nome',
      colSource: 'Origine',
      colRank: 'Priorità',
      colState: 'Stato',
      colModel: 'Visibile al modello',
      colChars: "Caratteri dell'annuncio",
      colActions: 'Azioni',
      actionEnable: 'Abilita',
      actionDisable: 'Disabilita',
      actionEdit: 'Modifica',
      actionDelete: 'Elimina',
      actionImport: 'Importa',
      shadowedBy: 'Oscurato',
      shadowedByHint: 'Una skill con lo stesso nome da una fonte più forte oscura questa; il modello non la vede mai',
      duplicateGroup: 'Conflitto di nome',
      winner: 'Vincitore',
      noSkills: 'Nessuna skill trovata',
      loading: 'Caricamento…',
      saveSuccess: 'Salvato',
      saveFailed: 'Salvataggio non riuscito',
      deleteConfirm: 'Eliminare questa skill?',
      deleteSuccess: 'Eliminato',
      importTitle: 'Importa archivio di skill',
      importHint: 'Accetta archivi .zip; i link simbolici vengono saltati',
      importSuccess: 'Importazione completata',
      importBlocked: "Importazione bloccata dall'audit",
      auditOk: 'OK',
      auditWarn: 'Sospetto',
      auditFail: 'Bloccato',
      auditSkipped: 'Non valutato',
      auditSkippedHint: 'Impossibile valutare (non è un’anomalia); escluso dai totali',
      auditPassed: 'Audit superato',
      budgetTotal: 'Tutte le skill',
      budgetAnnounced: 'Visibili al modello',
      budgetSkipped: 'Oscurate / disabilitate',
      budgetOverLimit: 'Oltre il limite',
      settingsTitle: 'Impostazioni di Skill Harbor',
      settingsBudgetLimit: "Limite di caratteri dell'annuncio per skill",
      settingsAnnounce: 'Scrivi gli annunci delle skill nel prompt di sistema',
      settingsAnnounceHint: 'Disattivato per impostazione predefinita; se attivo, gli annunci restano sotto 200 caratteri',
      settingsManagementOnly: 'Solo gestione',
      settingsManagementOnlyHint: 'Se attivo: nessun provider, nessuno strumento, nessuna lettura delle directory delle skill',
      errorUntrusted: "Origine della richiesta non attendibile",
      errorCsrf: 'Intestazione di sicurezza mancante',
      errorMethod: 'Metodo non consentito',
      errorPath: 'Percorso non attendibile',
      errorReadOnly: 'Questa voce non è scrivibile',
      disabledSection: 'Archivio disabilitate',
      disabledUnknown: 'Origine sconosciuta',
      disabledOrphan: 'Collegamento rotto',
      disabledModeLink: 'Collegamento',
      disabledModeCopy: 'Copia',
      actionRestore: 'Ripristina',
      actionClearDisabled: 'Elimina voce',
      clearDisabledConfirm: "Rimuovere definitivamente questa voce dall'archivio disabilitate? Un collegamento viene solo scollegato; una directory copiata viene eliminata col suo contenuto.",
      dropTitle: 'Rilascia un indirizzo skill',
      dropHint: "Trascina qui un link GitHub / cartella locale, o incolla e premi Invio",
      dropPlaceholder: 'https://github.com/… o un percorso locale',
      dropPreview: 'Analizza',
      dropApply: 'Applica',
      dropCancel: 'Annulla',
      dropTargetRoot: 'Radice di destinazione',
      dropModeLabel: 'Modalità',
      dropModeLink: 'Collegamento',
      dropModeCopy: 'Copia',
      dropKindLabel: 'Origine',
      dropKindDir: 'Cartella locale',
      dropKindUrl: 'Collegamento remoto',
      dropKindArchive: 'Archivio',
      dropPreviewNote: "Questa origine si installa copiando; il contenuto è verificato all'applicazione",
      dropShadowed: 'Oscurato/conflitto',
      dropNoPath: 'Il browser non può leggere un percorso assoluto; solo copia',
      dropLinkOnly: 'Questa origine può solo essere copiata',
      dropAuditFail: 'Elementi sospetti; installare comunque?',
      dropApplied: 'Installato',
      dropNameConflict: 'Conflitto di nome o oscurato',
      dropNoSkillMd: 'Nessun SKILL.md nell’albero dei file',
      dropMultiRoot: 'Trascina una sola cartella o zip alla volta',
      dropFileTooLarge: 'File troppo grande o tipo non supportato (solo zip)',
      /* market (0.9.0-rc.0) */
      tabMarket: 'Mercato',
      tabVault: 'Coordinamento',
      vaultRefresh: 'aggiorna matrice',
      vaultSelectAll: 'seleziona tutto',
      vaultPreview: 'anteprima importazione',
      vaultApply: 'applica a SSOT',
      vaultArm: 'conferma applicazione',
      vaultApplying: 'in corso…',
      vaultRollback: 'ripristina',
      vaultSsot: 'SSOT',
      vaultLoading: 'caricamento…',
      vaultEmpty: 'nessuna riga da mostrare',
      vaultColSkill: 'skill',
      vaultStateDirect: 'diretto',
      vaultStateShadow: 'ombra',
      vaultStateMissing: 'mancante',
      vaultStateDangling: 'interrotto',
      vaultStateOccupied: 'occupato',
      vaultCopyOnly: 'solo copia',
      vaultFormLink: 'collegamento',
      vaultSwitch: 'interruttore',
      vaultDshShadow: 'oscurato in DSH',
      vaultForeign: 'omonimo',
      vaultNotInSsot: 'fuori SSOT',
      vaultAdoptable: 'importabile',
      vaultPolicyRank: 'per priorità',
      vaultPolicyRename: 'rinomina e mantieni',
      vaultPolicySkip: 'salta perdenti',
      vaultPlanTitle: 'piano di importazione',
      vaultMoves: 'spostamenti',
      vaultConflicts: 'decisione manuale',
      vaultSkipped: 'saltati',
      vaultShadows: 'ombre',
      vaultApplied: 'importato',
      vaultRolledBack: 'ripristinato',
      vaultScopeUser: 'utente',
      vaultScopeProject: 'progetto',
      vaultSource: 'origine',
      vaultColumns: 'colonne',
      marketSearch: 'Cerca nome o descrizione',
      marketSourceAll: 'Tutte le fonti',
      marketSource: 'Fonte',
      marketRefresh: 'Aggiorna',
      marketEntries: 'Voci',
      marketCacheAge: 'Cache',
      marketBuiltin: 'integrato',
      marketDeferred: 'in coda',
      marketEmpty: 'Nessuna voce corrispondente o nessuna fonte aggiunta',
      marketNameInvalid: 'Nome non valido',
      marketDetails: 'Dettagli',
      marketInstall: 'Installa',
      marketInstallSoon: 'Installa nella prossima build',
      /* market install (0.9.0-rc.1) */
      marketPreview: 'Anteprima installazione',
      marketPreviewInstall: 'Anteprima installazione',
      marketEmptyHint: 'Aggiorna il catalogo o aggiungi una sorgente repository nelle impostazioni e riprova',
      marketAddSource: 'Aggiungi sorgente',
      marketRetry: 'Riprova',
      marketTargetRoot: 'Radice destino',
      marketWillWrite: 'File scritti',
      marketWarnings: 'Note',
      marketConfirmArm: 'Avvisi di audit, cliccare di nuovo per confermare',
      marketConfirmYes: 'Conferma',
      marketConfirmNo: 'Annulla',
      marketInstalled: 'Installato',
      marketStale: 'Aggiornamento disponibile',
      marketApplying: 'Installazione…',
      marketInstallDone: 'Installazione completata',
      marketInstallFail: 'Installazione bloccata',
      /* market ops (0.9.0-rc.2) */
      marketInstalledTitle: 'Installati',
      marketCheckUpdates: 'Controlla aggiornamenti',
      marketUpdating: 'Verifica…',
      marketNoInstalls: 'Nessun elemento installato dal market',
      marketUninstall: 'Disinstalla',
      marketUninstallArm: 'Clicca di nuovo per disinstallare',
      marketUninstallYes: 'Conferma disinstallazione',
      marketUninstallDone: 'Disinstallato',
      marketUninstallKept: 'Alcuni file conservati (modificati)',
      marketJobRunning: 'Installazione in corso',
      marketJobCancel: 'Annulla installazione',
      marketJobCanceled: 'Annullato, nulla scritto',
      marketStaleTo: 'Aggiorna a',
      marketAll: 'Tutti',
      marketRejected: 'Rifiutati',
      marketSortName: 'Per nome',
      marketSortSource: 'Per fonte',
      marketSortAudit: 'Per audit',
      marketVerdictOk: 'Superato',
      marketVerdictWarn: 'Avviso',
      marketVerdictFail: 'Non superato',
      marketVerdictUnknown: 'In attesa',
      marketPendingDescription: 'Descrizione in attesa — nuovo tentativo…',
    }

    const ru = {
      panelTitle: 'Skill Harbor',
      tabOverview: 'Обзор',
      tabAudit: 'Аудит',
      tabBudget: 'Бюджет',
      stateEditable: 'Редактируемо',
      stateProviderFile: 'Файл провайдера',
      stateVirtual: 'Виртуально',
      stateEditableHint: 'Эта панель нашла SKILL.md, поэтому файл можно редактировать',
      stateProviderFileHint: 'Хост сообщает о файле инструкций, который эта панель не нашла; файл существует, но недоступен для записи',
      stateVirtualHint: 'Хост не сообщает о файле инструкций: локального файла действительно нет',
      stateLinked: 'Ссылка',
      stateLinkedHint: 'Ссылка (ярлык), указывающая в другое место',
      actionDisableLink: 'Отключить ссылку',
      actionEnableLink: 'Восстановить ссылку',
      linkDisableConfirm: 'Отключить эту ссылку? Переименовывается только ссылка, цель не затрагивается.',
      actionDeleteLink: 'Удалить ссылку',
      linkDeleteConfirm: 'Удалить эту ссылку? Удаляется только сама ссылка, целевой каталог остаётся нетронутым.',
      sourceProjectDsh: 'Проект .dsh',
      sourceProjectAgents: 'Проект .agents',
      sourceRuntime: 'Среда выполнения',
      sourceCustom: 'Пользовательские каталоги',
      sourceUserDsh: 'Пользователь .dsh',
      sourceUserAgents: 'Пользователь .agents',
      sourceBundled: 'Встроенные',
      colName: 'Имя',
      colSource: 'Источник',
      colRank: 'Приоритет',
      colState: 'Состояние',
      colModel: 'Видно модели',
      colChars: 'Символы объявления',
      colActions: 'Действия',
      actionEnable: 'Включить',
      actionDisable: 'Отключить',
      actionEdit: 'Изменить',
      actionDelete: 'Удалить',
      actionImport: 'Импорт',
      shadowedBy: 'Перекрыто',
      shadowedByHint: 'Навык с тем же именем из более сильного источника перекрывает этот; модель его не видит',
      duplicateGroup: 'Конфликт имён',
      winner: 'Победитель',
      noSkills: 'Навыки не найдены',
      loading: 'Загрузка…',
      saveSuccess: 'Сохранено',
      saveFailed: 'Не удалось сохранить',
      deleteConfirm: 'Удалить этот навык?',
      deleteSuccess: 'Удалено',
      importTitle: 'Импорт архива навыков',
      importHint: 'Поддерживаются архивы .zip; символические ссылки пропускаются',
      importSuccess: 'Импорт завершён',
      importBlocked: 'Импорт заблокирован аудитом',
      auditOk: 'Норма',
      auditWarn: 'Подозрительно',
      auditFail: 'Заблокировано',
      auditSkipped: 'Не оценено',
      auditSkippedHint: 'Оценить невозможно (это не аномалия); не входит в итоги',
      auditPassed: 'Аудит пройден',
      budgetTotal: 'Все навыки',
      budgetAnnounced: 'Видно модели',
      budgetSkipped: 'Перекрыто / отключено',
      budgetOverLimit: 'Сверх лимита',
      settingsTitle: 'Настройки Skill Harbor',
      settingsBudgetLimit: 'Лимит символов объявления на навык',
      settingsAnnounce: 'Записывать объявления навыков в системный промпт',
      settingsAnnounceHint: 'По умолчанию выключено; при включении объявления короче 200 символов',
      settingsManagementOnly: 'Только управление',
      settingsManagementOnlyHint: 'Если включено: без провайдера, без инструментов, без чтения каталогов навыков',
      errorUntrusted: 'Источник запроса не является доверенным',
      errorCsrf: 'Отсутствует заголовок безопасности',
      errorMethod: 'Метод не разрешён',
      errorPath: 'Недоверенный путь',
      errorReadOnly: 'Эта запись недоступна для записи',
      disabledSection: 'Отключённые',
      disabledUnknown: 'Неизвестный источник',
      disabledOrphan: 'Потерянная ссылка',
      disabledModeLink: 'Ссылка',
      disabledModeCopy: 'Копия',
      actionRestore: 'Восстановить',
      actionClearDisabled: 'Удалить запись',
      clearDisabledConfirm: 'Навсегда удалить эту запись из библиотеки отключённых? Ссылка лишь отвязывается, цель остаётся; скопированный каталог удаляется вместе с содержимым.',
      dropTitle: 'Перетащите адрес навыка',
      dropHint: 'Перетащите ссылку GitHub / локальную папку или вставьте и нажмите Enter',
      dropPlaceholder: 'https://github.com/… или локальный путь',
      dropPreview: 'Разобрать',
      dropApply: 'Применить',
      dropCancel: 'Отмена',
      dropTargetRoot: 'Целевой корень',
      dropModeLabel: 'Режим',
      dropModeLink: 'Ссылка',
      dropModeCopy: 'Копия',
      dropKindLabel: 'Источник',
      dropKindDir: 'Локальная папка',
      dropKindUrl: 'Удалённая ссылка',
      dropKindArchive: 'Архив',
      dropPreviewNote: 'Этот источник устанавливается копированием; содержимое проверяется при применении',
      dropShadowed: 'Перекрыто/конфликт',
      dropNoPath: 'Браузер не может прочитать абсолютный путь; только копия',
      dropLinkOnly: 'Этот источник можно только скопировать',
      dropAuditFail: 'Есть подозрительные элементы; установить?',
      dropApplied: 'Установлено',
      dropNameConflict: 'Конфликт имён или перекрыто',
      dropNoSkillMd: 'В дереве файлов нет SKILL.md',
      dropMultiRoot: 'Перетаскивайте по одной папке или zip-архиву',
      dropFileTooLarge: 'Файл слишком большой или тип не поддерживается (только zip)',
      /* market (0.9.0-rc.0) */
      tabMarket: 'Маркет',
      tabVault: 'Координация',
      vaultRefresh: 'обновить матрицу',
      vaultSelectAll: 'выбрать всё',
      vaultPreview: 'предпросмотр импорта',
      vaultApply: 'применить в SSOT',
      vaultArm: 'подтвердить применение',
      vaultApplying: 'выполняется…',
      vaultRollback: 'откатить',
      vaultSsot: 'SSOT',
      vaultLoading: 'загрузка…',
      vaultEmpty: 'нет строк для отображения',
      vaultColSkill: 'навык',
      vaultStateDirect: 'прямой',
      vaultStateShadow: 'тень',
      vaultStateMissing: 'отсутствует',
      vaultStateDangling: 'битая ссылка',
      vaultStateOccupied: 'занят',
      vaultCopyOnly: 'только копия',
      vaultFormLink: 'ссылка',
      vaultSwitch: 'переключатель',
      vaultDshShadow: 'перекрыт в DSH',
      vaultForeign: 'тёзка',
      vaultNotInSsot: 'вне SSOT',
      vaultAdoptable: 'к импорту доступно',
      vaultPolicyRank: 'по приоритету',
      vaultPolicyRename: 'переименовать',
      vaultPolicySkip: 'пропустить проигравших',
      vaultPlanTitle: 'план импорта',
      vaultMoves: 'перемещения',
      vaultConflicts: 'нужно решение вручную',
      vaultSkipped: 'пропущено',
      vaultShadows: 'тени',
      vaultApplied: 'импортировано',
      vaultRolledBack: 'откатано',
      vaultScopeUser: 'пользователь',
      vaultScopeProject: 'проект',
      vaultSource: 'источник',
      vaultColumns: 'столбцы',
      marketSearch: 'Поиск по имени или описанию',
      marketSourceAll: 'Все источники',
      marketSource: 'Источник',
      marketRefresh: 'Обновить',
      marketEntries: 'Записи',
      marketCacheAge: 'Кэш',
      marketBuiltin: 'встроенный',
      marketDeferred: 'в очереди',
      marketEmpty: 'Нет совпадений или источник ещё не добавлен',
      marketNameInvalid: 'Некорректное имя',
      marketDetails: 'Подробнее',
      marketInstall: 'Установить',
      marketInstallSoon: 'Установка откроется в следующей сборке',
      /* market install (0.9.0-rc.1) */
      marketPreview: 'Предпросмотр установки',
      marketPreviewInstall: 'Просмотр установки',
      marketEmptyHint: 'Обновите каталог или добавьте источник репозитория в настройках и повторите попытку',
      marketAddSource: 'Добавить источник',
      marketRetry: 'Повторить',
      marketTargetRoot: 'Корень назначения',
      marketWillWrite: 'Будет записано',
      marketWarnings: 'Замечания',
      marketConfirmArm: 'Аудит с предупреждениями — кликните ещё раз',
      marketConfirmYes: 'Подтвердить установку',
      marketConfirmNo: 'Отмена',
      marketInstalled: 'Установлено',
      marketStale: 'Доступно обновление',
      marketApplying: 'Установка…',
      marketInstallDone: 'Установлено',
      marketInstallFail: 'Установка отклонена',
      /* market ops (0.9.0-rc.2) */
      marketInstalledTitle: 'Установлено',
      marketCheckUpdates: 'Проверить обновления',
      marketUpdating: 'Проверка…',
      marketNoInstalls: 'Нет установленных из каталога',
      marketUninstall: 'Удалить',
      marketUninstallArm: 'Кликните ещё раз для удаления',
      marketUninstallYes: 'Подтвердить удаление',
      marketUninstallDone: 'Удалено',
      marketUninstallKept: 'Некоторые файлы оставлены (изменены)',
      marketJobRunning: 'Установка выполняется',
      marketJobCancel: 'Отменить установку',
      marketJobCanceled: 'Отменено, ничего не записано',
      marketStaleTo: 'Обновить до',
      marketAll: 'Все',
      marketRejected: 'Отклонено',
      marketSortName: 'По названию',
      marketSortSource: 'По источнику',
      marketSortAudit: 'По аудиту',
      marketVerdictOk: 'Пройдено',
      marketVerdictWarn: 'Предупреждение',
      marketVerdictFail: 'Не пройдено',
      marketVerdictUnknown: 'Ожидается',
      marketPendingDescription: 'Описание ожидается — повторная попытка…',
    }

    const es = {
      panelTitle: 'Skill Harbor',
      tabOverview: 'Resumen',
      tabAudit: 'Auditoría',
      tabBudget: 'Presupuesto',
      stateEditable: 'Editable',
      stateProviderFile: 'Archivo del proveedor',
      stateVirtual: 'Virtual',
      stateEditableHint: 'Este panel encontró un SKILL.md, por lo que se puede editar',
      stateProviderFileHint: 'El host informa de un archivo de instrucciones que este panel no encontró; el archivo existe pero no es escribible',
      stateVirtualHint: 'El host no informa de ningún archivo de instrucciones: realmente no hay archivo local',
      stateLinked: 'Enlace',
      stateLinkedHint: 'Un enlace (acceso directo) que apunta a otro lugar',
      actionDisableLink: 'Desactivar enlace',
      actionEnableLink: 'Restaurar enlace',
      linkDisableConfirm: '¿Desactivar este enlace? Solo se renombra el enlace; su destino no se toca.',
      actionDeleteLink: 'Eliminar enlace',
      linkDeleteConfirm: '¿Eliminar este enlace? Solo se elimina el enlace; el directorio de destino no se borra.',
      sourceProjectDsh: 'Proyecto .dsh',
      sourceProjectAgents: 'Proyecto .agents',
      sourceRuntime: 'Ejecución',
      sourceCustom: 'Directorios personalizados',
      sourceUserDsh: 'Usuario .dsh',
      sourceUserAgents: 'Usuario .agents',
      sourceBundled: 'Integrado',
      colName: 'Nombre',
      colSource: 'Origen',
      colRank: 'Prioridad',
      colState: 'Estado',
      colModel: 'Visible para el modelo',
      colChars: 'Caracteres de anuncio',
      colActions: 'Acciones',
      actionEnable: 'Activar',
      actionDisable: 'Desactivar',
      actionEdit: 'Editar',
      actionDelete: 'Eliminar',
      actionImport: 'Importar',
      shadowedBy: 'Ocultado',
      shadowedByHint: 'Una skill con el mismo nombre de un origen más fuerte oculta esta; el modelo nunca la ve',
      duplicateGroup: 'Conflicto de nombre',
      winner: 'Ganador',
      noSkills: 'No se encontraron skills',
      loading: 'Cargando…',
      saveSuccess: 'Guardado',
      saveFailed: 'Error al guardar',
      deleteConfirm: '¿Eliminar esta skill?',
      deleteSuccess: 'Eliminado',
      importTitle: 'Importar archivo de skills',
      importHint: 'Acepta archivos .zip; los enlaces simbólicos se omiten',
      importSuccess: 'Importación completada',
      importBlocked: 'Importación bloqueada por la auditoría',
      auditOk: 'Correcto',
      auditWarn: 'Sospechoso',
      auditFail: 'Bloqueado',
      auditSkipped: 'No evaluado',
      auditSkippedHint: 'No se puede evaluar (no es una anomalía); excluido de los totales',
      auditPassed: 'Auditoría superada',
      budgetTotal: 'Todas las skills',
      budgetAnnounced: 'Visibles para el modelo',
      budgetSkipped: 'Ocultadas / desactivadas',
      budgetOverLimit: 'Sobre el límite',
      settingsTitle: 'Ajustes de Skill Harbor',
      settingsBudgetLimit: 'Límite de caracteres de anuncio por skill',
      settingsAnnounce: 'Escribir anuncios de skills en el prompt del sistema',
      settingsAnnounceHint: 'Desactivado por defecto; si se activa, los anuncios quedan bajo 200 caracteres',
      settingsManagementOnly: 'Solo gestión',
      settingsManagementOnlyHint: 'Si se activa: sin proveedor, sin herramientas, sin leer directorios de skills',
      errorUntrusted: 'El origen de la petición no es de confianza',
      errorCsrf: 'Falta la cabecera de seguridad',
      errorMethod: 'Método no permitido',
      errorPath: 'Ruta no confiable',
      errorReadOnly: 'Esta entrada no es escribible',
      disabledSection: 'Biblioteca desactivada',
      disabledUnknown: 'Origen desconocido',
      disabledOrphan: 'Enlace roto',
      disabledModeLink: 'Enlace',
      disabledModeCopy: 'Copia',
      actionRestore: 'Restaurar',
      actionClearDisabled: 'Purgar entrada',
      clearDisabledConfirm: '¿Eliminar permanentemente esta entrada de la biblioteca desactivada? Un enlace solo se desacopla; un directorio copiado se borra con su contenido.',
      dropTitle: 'Suelta una dirección de skill',
      dropHint: 'Arrastra aquí un enlace de GitHub / carpeta local, o pega y pulsa Enter',
      dropPlaceholder: 'https://github.com/… o una ruta local',
      dropPreview: 'Analizar',
      dropApply: 'Aplicar',
      dropCancel: 'Cancelar',
      dropTargetRoot: 'Raíz de destino',
      dropModeLabel: 'Modo',
      dropModeLink: 'Enlace',
      dropModeCopy: 'Copia',
      dropKindLabel: 'Origen',
      dropKindDir: 'Carpeta local',
      dropKindUrl: 'Enlace remoto',
      dropKindArchive: 'Archivo',
      dropPreviewNote: 'Este origen se instala por copia; contenido auditado al aplicar',
      dropShadowed: 'Ocultado/conflicto',
      dropNoPath: 'El navegador no puede leer una ruta absoluta; solo copia',
      dropLinkOnly: 'Este origen solo puede copiarse',
      dropAuditFail: 'Hay elementos sospechosos; ¿instalar de todos modos?',
      dropApplied: 'Instalado',
      dropNameConflict: 'Conflicto de nombre u ocultado',
      dropNoSkillMd: 'No se encontró SKILL.md en el árbol de archivos',
      dropMultiRoot: 'Suelta una sola carpeta o zip a la vez',
      dropFileTooLarge: 'Archivo demasiado grande o tipo no admitido (solo zip)',
      /* market (0.9.0-rc.0) */
      tabMarket: 'Mercado',
      tabVault: 'Coordinación',
      vaultRefresh: 'actualizar matriz',
      vaultSelectAll: 'seleccionar todo',
      vaultPreview: 'vista previa de adopción',
      vaultApply: 'aplicar al SSOT',
      vaultArm: 'confirmar aplicación',
      vaultApplying: 'en curso…',
      vaultRollback: 'revertir',
      vaultSsot: 'SSOT',
      vaultLoading: 'cargando…',
      vaultEmpty: 'no hay filas que mostrar',
      vaultColSkill: 'skill',
      vaultStateDirect: 'directo',
      vaultStateShadow: 'sombra',
      vaultStateMissing: 'faltante',
      vaultStateDangling: 'roto',
      vaultStateOccupied: 'ocupado',
      vaultCopyOnly: 'solo copia',
      vaultFormLink: 'enlace',
      vaultSwitch: 'interruptor',
      vaultDshShadow: 'eclipsado en DSH',
      vaultForeign: 'homónimo',
      vaultNotInSsot: 'fuera del SSOT',
      vaultAdoptable: 'adoptable',
      vaultPolicyRank: 'por prioridad',
      vaultPolicyRename: 'renombrar y conservar',
      vaultPolicySkip: 'omitir perdedores',
      vaultPlanTitle: 'plan de adopción',
      vaultMoves: 'movimientos',
      vaultConflicts: 'requiere decisión manual',
      vaultSkipped: 'omitidos',
      vaultShadows: 'sombras',
      vaultApplied: 'adoptado',
      vaultRolledBack: 'revertido',
      vaultScopeUser: 'usuario',
      vaultScopeProject: 'proyecto',
      vaultSource: 'fuente',
      vaultColumns: 'columnas',
      marketSearch: 'Buscar por nombre o descripción',
      marketSourceAll: 'Todas las fuentes',
      marketSource: 'Fuente',
      marketRefresh: 'Actualizar',
      marketEntries: 'Entradas',
      marketCacheAge: 'Caché',
      marketBuiltin: 'integrado',
      marketDeferred: 'en cola',
      marketEmpty: 'Sin coincidencias o aún no has añadido fuentes',
      marketNameInvalid: 'Nombre no válido',
      marketDetails: 'Detalles',
      marketInstall: 'Instalar',
      marketInstallSoon: 'La instalación llega en la siguiente versión',
      /* market install (0.9.0-rc.1) */
      marketPreview: 'Vista previa de instalación',
      marketPreviewInstall: 'Vista previa de instalación',
      marketEmptyHint: 'Actualiza el catálogo o añade una fuente de repositorio en ajustes y vuelve a intentarlo',
      marketAddSource: 'Añadir fuente',
      marketRetry: 'Reintentar',
      marketTargetRoot: 'Raíz destino',
      marketWillWrite: 'Escribirá',
      marketWarnings: 'Avisos',
      marketConfirmArm: 'Auditoría con avisos: clic de nuevo para confirmar',
      marketConfirmYes: 'Confirmar instalación',
      marketConfirmNo: 'Cancelar',
      marketInstalled: 'Instalado',
      marketStale: 'Actualización disponible',
      marketApplying: 'Instalando…',
      marketInstallDone: 'Instalación completa',
      marketInstallFail: 'Instalación bloqueada',
      /* market ops (0.9.0-rc.2) */
      marketInstalledTitle: 'Instalados',
      marketCheckUpdates: 'Comprobar actualizaciones',
      marketUpdating: 'Comprobando…',
      marketNoInstalls: 'Sin instalaciones desde el mercado',
      marketUninstall: 'Desinstalar',
      marketUninstallArm: 'Clic de nuevo para desinstalar',
      marketUninstallYes: 'Confirmar desinstalación',
      marketUninstallDone: 'Desinstalado',
      marketUninstallKept: 'Algunos archivos quedan (editados)',
      marketJobRunning: 'Instalación en curso',
      marketJobCancel: 'Cancelar instalación',
      marketJobCanceled: 'Cancelado, sin escritura',
      marketStaleTo: 'Actualizar a',
      marketAll: 'Todos',
      marketRejected: 'Rechazados',
      marketSortName: 'Por nombre',
      marketSortSource: 'Por fuente',
      marketSortAudit: 'Por auditoría',
      marketVerdictOk: 'Correcto',
      marketVerdictWarn: 'Aviso',
      marketVerdictFail: 'Fallido',
      marketVerdictUnknown: 'Pendiente',
      marketPendingDescription: 'Descripción pendiente — reintentando…',
    }

    const pt = {
      panelTitle: 'Skill Harbor',
      tabOverview: 'Visão geral',
      tabAudit: 'Auditoria',
      tabBudget: 'Orçamento',
      stateEditable: 'Editável',
      stateProviderFile: 'Arquivo do provedor',
      stateVirtual: 'Virtual',
      stateEditableHint: 'Este painel encontrou um SKILL.md, então pode ser editado',
      stateProviderFileHint: 'O host relata um arquivo de instruções que este painel não encontrou; o arquivo existe mas não é gravável',
      stateVirtualHint: 'O host não relata nenhum arquivo de instruções: realmente não há arquivo local',
      stateLinked: 'Link',
      stateLinkedHint: 'Um link (atalho) apontando para outro lugar',
      actionDisableLink: 'Desativar link',
      actionEnableLink: 'Restaurar link',
      linkDisableConfirm: 'Desativar este link? Apenas o link é renomeado; o destino não é tocado.',
      actionDeleteLink: 'Excluir link',
      linkDeleteConfirm: 'Excluir este link? Apenas o link é removido; o diretório de destino não é apagado.',
      sourceProjectDsh: 'Projeto .dsh',
      sourceProjectAgents: 'Projeto .agents',
      sourceRuntime: 'Execução',
      sourceCustom: 'Diretórios personalizados',
      sourceUserDsh: 'Usuário .dsh',
      sourceUserAgents: 'Usuário .agents',
      sourceBundled: 'Embutido',
      colName: 'Nome',
      colSource: 'Origem',
      colRank: 'Prioridade',
      colState: 'Estado',
      colModel: 'Visível ao modelo',
      colChars: 'Caracteres do anúncio',
      colActions: 'Ações',
      actionEnable: 'Ativar',
      actionDisable: 'Desativar',
      actionEdit: 'Editar',
      actionDelete: 'Excluir',
      actionImport: 'Importar',
      shadowedBy: 'Ocultada',
      shadowedByHint: 'Uma skill de mesmo nome de uma origem mais forte oculta esta; o modelo nunca a vê',
      duplicateGroup: 'Conflito de nome',
      winner: 'Vencedor',
      noSkills: 'Nenhuma skill encontrada',
      loading: 'Carregando…',
      saveSuccess: 'Salvo',
      saveFailed: 'Falha ao salvar',
      deleteConfirm: 'Excluir esta skill?',
      deleteSuccess: 'Excluído',
      importTitle: 'Importar arquivo de skills',
      importHint: 'Aceita arquivos .zip; links simbólicos são ignorados',
      importSuccess: 'Importação concluída',
      importBlocked: 'Importação bloqueada pela auditoria',
      auditOk: 'OK',
      auditWarn: 'Suspeito',
      auditFail: 'Bloqueado',
      auditSkipped: 'Não avaliado',
      auditSkippedHint: 'Não é possível avaliar (não é uma anomalia); excluído dos totais',
      auditPassed: 'Auditoria aprovada',
      budgetTotal: 'Todas as skills',
      budgetAnnounced: 'Visíveis ao modelo',
      budgetSkipped: 'Ocultadas / desativadas',
      budgetOverLimit: 'Acima do limite',
      settingsTitle: 'Configurações do Skill Harbor',
      settingsBudgetLimit: 'Limite de caracteres do anúncio por skill',
      settingsAnnounce: 'Escrever anúncios de skills no prompt do sistema',
      settingsAnnounceHint: 'Desativado por padrão; se ativado, os anúncios ficam abaixo de 200 caracteres',
      settingsManagementOnly: 'Somente gerenciamento',
      settingsManagementOnlyHint: 'Se ativado: sem provedor, sem ferramentas, sem leitura de diretórios de skills',
      errorUntrusted: 'A origem da requisição não é confiável',
      errorCsrf: 'Cabeçalho de segurança ausente',
      errorMethod: 'Método não permitido',
      errorPath: 'Caminho não confiável',
      errorReadOnly: 'Esta entrada não é gravável',
      disabledSection: 'Biblioteca desativada',
      disabledUnknown: 'Origem desconhecida',
      disabledOrphan: 'Link quebrado',
      disabledModeLink: 'Link',
      disabledModeCopy: 'Cópia',
      actionRestore: 'Restaurar',
      actionClearDisabled: 'Remover entrada',
      clearDisabledConfirm: 'Remover permanentemente esta entrada da biblioteca desativada? Um link apenas desacopla a entrada; um diretório copiado é apagado com seu conteúdo.',
      dropTitle: 'Solte um endereço de skill',
      dropHint: 'Arraste um link do GitHub / pasta local aqui, ou cole e pressione Enter',
      dropPlaceholder: 'https://github.com/… ou um caminho local',
      dropPreview: 'Analisar',
      dropApply: 'Aplicar',
      dropCancel: 'Cancelar',
      dropTargetRoot: 'Raiz de destino',
      dropModeLabel: 'Modo',
      dropModeLink: 'Link',
      dropModeCopy: 'Cópia',
      dropKindLabel: 'Origem',
      dropKindDir: 'Pasta local',
      dropKindUrl: 'Link remoto',
      dropKindArchive: 'Arquivo',
      dropPreviewNote: 'Esta origem é instalada por cópia; conteúdo auditado ao aplicar',
      dropShadowed: 'Ocultada/conflito',
      dropNoPath: 'O navegador não consegue ler um caminho absoluto; apenas cópia',
      dropLinkOnly: 'Esta origem só pode ser copiada',
      dropAuditFail: 'Há itens suspeitos; instalar mesmo assim?',
      dropApplied: 'Instalado',
      dropNameConflict: 'Conflito de nome ou ocultada',
      dropNoSkillMd: 'Nenhum SKILL.md na árvore de arquivos',
      dropMultiRoot: 'Solte uma pasta ou zip por vez',
      dropFileTooLarge: 'Arquivo grande demais ou tipo não suportado (somente zip)',
      /* market (0.9.0-rc.0) */
      tabMarket: 'Mercado',
      tabVault: 'Coordenação',
      vaultRefresh: 'atualizar matriz',
      vaultSelectAll: 'selecionar tudo',
      vaultPreview: 'prévia de adoção',
      vaultApply: 'aplicar no SSOT',
      vaultArm: 'confirmar aplicação',
      vaultApplying: 'em andamento…',
      vaultRollback: 'reverter',
      vaultSsot: 'SSOT',
      vaultLoading: 'carregando…',
      vaultEmpty: 'sem linhas para exibir',
      vaultColSkill: 'skill',
      vaultStateDirect: 'direto',
      vaultStateShadow: 'sombra',
      vaultStateMissing: 'ausente',
      vaultStateDangling: 'quebrada',
      vaultStateOccupied: 'ocupado',
      vaultCopyOnly: 'só cópia',
      vaultFormLink: 'link',
      vaultSwitch: 'interruptor',
      vaultDshShadow: 'ofuscado no DSH',
      vaultForeign: 'homônimo',
      vaultNotInSsot: 'fora do SSOT',
      vaultAdoptable: 'adotável',
      vaultPolicyRank: 'por prioridade',
      vaultPolicyRename: 'renomear e manter',
      vaultPolicySkip: 'pular perdedores',
      vaultPlanTitle: 'plano de adoção',
      vaultMoves: 'movimentações',
      vaultConflicts: 'exige decisão manual',
      vaultSkipped: 'pulados',
      vaultShadows: 'sombras',
      vaultApplied: 'adotado',
      vaultRolledBack: 'revertido',
      vaultScopeUser: 'usuário',
      vaultScopeProject: 'projeto',
      vaultSource: 'fonte',
      vaultColumns: 'colunas',
      marketSearch: 'Buscar por nome ou descrição',
      marketSourceAll: 'Todas as fontes',
      marketSource: 'Fonte',
      marketRefresh: 'Atualizar',
      marketEntries: 'Itens',
      marketCacheAge: 'Cache',
      marketBuiltin: 'integrado',
      marketDeferred: 'na fila',
      marketEmpty: 'Nenhum item correspondente ou nenhuma fonte adicionada',
      marketNameInvalid: 'Nome inválido',
      marketDetails: 'Detalhes',
      marketInstall: 'Instalar',
      marketInstallSoon: 'A instalação abre na próxima versão',
      /* market install (0.9.0-rc.1) */
      marketPreview: 'Pré-visualização da instalação',
      marketPreviewInstall: 'Pré-visualizar instalação',
      marketEmptyHint: 'Atualize o catálogo ou adicione uma fonte de repositório nas configurações e tente novamente',
      marketAddSource: 'Adicionar fonte',
      marketRetry: 'Tentar novamente',
      marketTargetRoot: 'Raiz de destino',
      marketWillWrite: 'Gravará',
      marketWarnings: 'Avisos',
      marketConfirmArm: 'Auditoria com avisos: clique de novo para confirmar',
      marketConfirmYes: 'Confirmar instalação',
      marketConfirmNo: 'Cancelar',
      marketInstalled: 'Instalado',
      marketStale: 'Atualização disponível',
      marketApplying: 'Instalando…',
      marketInstallDone: 'Instalação concluída',
      marketInstallFail: 'Instalação bloqueada',
      /* market ops (0.9.0-rc.2) */
      marketInstalledTitle: 'Instalados',
      marketCheckUpdates: 'Verificar atualizações',
      marketUpdating: 'Verificando…',
      marketNoInstalls: 'Nada instalado do mercado',
      marketUninstall: 'Desinstalar',
      marketUninstallArm: 'Clique de novo para desinstalar',
      marketUninstallYes: 'Confirmar desinstalação',
      marketUninstallDone: 'Desinstalado',
      marketUninstallKept: 'Alguns arquivos ficaram (editados)',
      marketJobRunning: 'Instalação em andamento',
      marketJobCancel: 'Cancelar instalação',
      marketJobCanceled: 'Cancelado, nada gravado',
      marketStaleTo: 'Atualizar para',
      marketAll: 'Todos',
      marketRejected: 'Rejeitados',
      marketSortName: 'Por nome',
      marketSortSource: 'Por fonte',
      marketSortAudit: 'Por auditoria',
      marketVerdictOk: 'Aprovado',
      marketVerdictWarn: 'Aviso',
      marketVerdictFail: 'Reprovado',
      marketVerdictUnknown: 'Pendente',
      marketPendingDescription: 'Descrição pendente — tentando novamente…',
    }

    const LOCALES = { zh, en, ja, ko, fr, de, it, ru, es, pt }

    /** 键集必须一致；测试用这个断言。 */
    const LOCALE_IDS = Object.keys(LOCALES)

    function localeKeySet(lang) {
      return Object.keys(LOCALES[lang] ?? {}).sort()
    }



    // ===== src/client/api.js =====
    /**
     * 客户端唯一 fetch 出口。
     *
     * 必须按 `document.baseURI` 解析 —— 反代带路径前缀（如 `/app/dsh/`）部署时，
     * 写死 `/api/...` 会打到站点根而不是应用根，全部 404。
     */

    const API_PREFIX = '/dsh-skill-harbor/api'
    const CSRF_HEADER = 'x-dsh-skill-harbor'

    /**
     * 相对路径 → 绝对 URL，锚定到 document.baseURI。
     * 非 `/` 开头或无 document 环境时原样返回。
     */
    function resolveApiUrl(path) {
      if (typeof path !== 'string') return String(path)
      try {
        if (path.startsWith('/') && typeof document !== 'undefined' && document.baseURI) {
          return new URL(path.slice(1), document.baseURI).href
        }
      } catch {
        /* 落到原样返回 */
      }
      return path
    }

    async function request(path, options = {}) {
      const url = resolveApiUrl(`${API_PREFIX}${path}`)
      const method = options.method ?? 'GET'
      const timeoutMs = options.timeoutMs ?? 0

      const headers = { ...options.headers }
      if (method !== 'GET' && method !== 'HEAD') {
        // 写方法必须带自定义头；跨站表单设不了这个头
        headers[CSRF_HEADER] = '1'
        if (options.body !== undefined) headers['content-type'] = 'application/json'
      }

      // 只给显式点名 timeoutMs 的读取套上限：真机 desktop 出现过首屏请求**永不返回**
      // （Electron 协议处理器还没就绪时发出的那一枪），界面就永久停在「加载中…」。挂住
      // 必须能变成明确错误，上层才谈得上重试。安装/预览这类本来就要几十秒的请求不套。
      const signal = timeoutMs > 0 && typeof AbortSignal?.timeout === 'function'
        ? AbortSignal.timeout(timeoutMs)
        : undefined

      const response = await fetch(url, {
        method,
        headers,
        credentials: 'same-origin',
        ...signal === undefined ? {} : { signal },
        ...options.body === undefined ? {} : { body: JSON.stringify(options.body) },
      })

      let payload = null
      try {
        payload = await response.json()
      } catch {
        payload = null
      }

      if (!response.ok) {
        const error = new Error(payload?.message ?? payload?.error ?? `HTTP ${response.status}`)
        error.status = response.status
        error.payload = payload
        throw error
      }
      return payload
    }

    const api = {
      // 首屏读取套 20s 上限：宁可明确报错并可重试，也不要界面无限等
      list: () => request('/list', { timeoutMs: 20_000 }),
      read: path => request(`/read?path=${encodeURIComponent(path)}`),
      audit: () => request('/audit'),
      budget: () => request('/budget'),
      setEnabled: (path, enabled) => request('/set-enabled', { method: 'POST', body: { path, enabled } }),
      update: (path, content) => request('/update', { method: 'POST', body: { path, content } }),
      remove: path => request('/delete', { method: 'POST', body: { path } }),
      importArchive: (archive, targetSource) =>
        request('/import', { method: 'POST', body: { archive, targetSource } }),
      // 链接/复制态技能：禁用（rc.0 起 = 入口 move 进 `.disabled/`，只动入口不碰目标）/恢复
      disableLink: name => request('/link/disable', { method: 'POST', body: { name } }),
      enableLink: name => request('/link/enable', { method: 'POST', body: { name } }),
      listDisabled: () => request('/link/disabled'),
      // 永久清理禁用库条目（链接只摘入口，真目录会删其内容）
      clearDisabled: name => request('/link/disabled', { method: 'DELETE', body: { name } }),
      // 删除链接（R1）：整个摘掉链接入口，目标目录保持原样
      deleteLink: name => request('/delete-link', { method: 'POST', body: { name } }),
      // 拖入地址：预览（只读）/ 应用（落盘）/ 历史
      dropPreview: src => request(`/drop/preview?src=${encodeURIComponent(src)}`),
      dropPreviewPost: payload => request('/drop/preview', { method: 'POST', body: payload }),
      dropApply: body => request('/drop/apply', { method: 'POST', body }),
      dropHistory: limit => request(`/drop/history?limit=${limit ?? 20}`),
      // 统筹 Vault：skill × agent 只读矩阵（0.8.0-rc.0）+ 收编（rc.1）
      vaultMatrix: () => request('/vault/matrix'),
      vaultAdoptPreview: body => request('/vault/adopt/preview', { method: 'POST', body: body ?? {} }),
      vaultAdoptApply: body => request('/vault/adopt/apply', { method: 'POST', body }),
      vaultAdoptRollback: runId => request('/vault/adopt/rollback', { method: 'POST', body: { runId } }),
      // 市场目录（0.9.0-rc.0，只读）：聚合浏览 + 单条目详情。同样套上限，
      // 因为冷启动那一次可能撞上服务端还没就绪。
      // 超时分级（rc.5）：首屏服务端只扫 ≤2 个未缓存源，30s 够；但**显式刷新 / 选定单源**
      // 是真要把那几十条正文抓完的，拿 20s 一刀切等于让刷新永远失败。
      marketCatalog: ({ q = '', source = '', refresh = false } = {}) => {
        const parts = []
        if (q !== '') parts.push(`q=${encodeURIComponent(q)}`)
        if (source !== '') parts.push(`source=${encodeURIComponent(source)}`)
        if (refresh) parts.push('refresh=1')
        const timeoutMs = refresh || source !== '' ? 120_000 : 30_000
        return request(`/market/catalog${parts.length > 0 ? `?${parts.join('&')}` : ''}`, { timeoutMs })
      },
      // 源台账（本地读盘，零网络）：目录还没回来时先用它把下拉框填上，
      // 否则用户看到的是「空下拉 + 加载中」，误以为一个源也没有
      marketSources: () => request('/market/sources', { timeoutMs: 10_000 }),
      marketItem: (sourceId, name) =>
        request(`/market/item?sourceId=${encodeURIComponent(sourceId)}&name=${encodeURIComponent(name)}`),
      // 市场安装（0.9.0-rc.1）：两段式，预览零写盘只给 token，apply 才落盘
      marketInstallPreview: body => request('/market/install-preview', { method: 'POST', body }),
      marketInstallApply: body => request('/market/install-apply', { method: 'POST', body }),
      marketInstalls: () => request('/market/installs'),
      // 市场更新/卸载/长任务（0.9.0-rc.2）
      marketUpdateCheck: body => request('/market/update-check', { method: 'POST', body: body ?? {} }),
      marketUninstall: body => request('/market/uninstall', { method: 'POST', body }),
      marketJob: id => request(`/market/jobs?id=${encodeURIComponent(id)}`),
      marketJobCancel: id => request('/market/jobs/cancel', { method: 'POST', body: { id } }),
    }

    /** 取某语言的字典，缺省回落 zh。 */
    function dict(lang) {
      return LOCALES[lang] ?? LOCALES.zh
    }



    // ===== src/client/labels.js =====
    /** 状态的显示标签（与 locales 分离，供 panel 复用）。 */
    const FILE_STATE_LABEL = Object.freeze({
      editable: 'editable',
      'provider-file': 'provider-file',
      virtual: 'virtual',
      // 链接（symlink / junction）：可见、可禁用，但目标只读（绝不跟随写入）。
      linked: 'linked',
    })


    // ===== src/client/dropzone.js =====
    /**
     * 拖入区（客户端半，rc.3）。
     *
     * 原生 DOM，**无任何顶层 import**（必须能被 scripts/build-client.mjs 内联成 classic
     * script；0.4.0–0.5.3 的教训：顶层 import 会让整批合并脚本 SyntaxError）。所有依赖
     * （api / 字典 t / refresh / roots）由 panel.js 以参数注入。
     *
     * 事件按 paste-dock 组教训走**捕获阶段** + preventDefault/stopImmediatePropagation，
     * 避免被别的 drop 插件抢事件。A/B 文本源（本地路径 / https URL）在 rc.3 落地；
     * C/D（浏览器 File 树 / zip）rc.4 并入 copy：树在客户端读成 {name,content}[]
     * 或 zip base64，走 POST /drop/preview + /drop/apply（服务端强制 copy）。
     */
    const txt = (s) => String(s == null ? '' : s)

    function mk(tag, props = {}, children = []) {
      const node = document.createElement(tag)
      for (const [key, value] of Object.entries(props)) {
        if (key === 'className') node.className = value
        else if (key === 'text') node.textContent = value
        else if (key === 'onClick') node.addEventListener('click', value)
        else if (key.startsWith('data-')) node.setAttribute(key, value)
        else node.setAttribute(key, value)
      }
      for (const child of children) node.append(child)
      return node
    }

    const readEntries = (reader) => new Promise((resolveP, rejectP) => reader.readEntries(resolveP, rejectP))
    const readText = (file) => new Promise((resolveP, rejectP) => {
      const r = new FileReader()
      r.onload = () => resolveP(String(r.result ?? ''))
      r.onerror = () => rejectP(r.error ?? new Error('read-failed'))
      r.readAsText(file)
    })
    const readBase64 = (file) => new Promise((resolveP, rejectP) => {
      const r = new FileReader()
      r.onload = () => resolveP(String(r.result ?? '').split(',')[1] ?? '')
      r.onerror = () => rejectP(r.error ?? new Error('read-failed'))
      r.readAsDataURL(file)
    })

    /** 递归展开 webkitGetAsEntry 树 → [{name(正斜杠相对路径), content}]；跳过隐藏目录。 */
    async function walkEntry(entry, prefix, out) {
      if (entry.isDirectory) {
        const reader = entry.createReader()
        for (;;) {
          const batch = await readEntries(reader)
          if (batch.length === 0) break
          for (const child of batch) {
            if (child.name.startsWith('.')) continue
            await walkEntry(child, `${prefix}${child.name}/`, out)
          }
        }
        return
      }
      out.push({ name: `${prefix}${entry.name}`, content: await readText(entry.file()) })
    }

    /**
     * @param {{api:object, t:object, refresh:()=>Promise<void>, roots:Array<{source:string}>}} deps
     */
    function createDropzone(deps) {
      const { api, t, refresh } = deps
      const state = { src: '', preview: null, busy: false, error: null, targetSource: null, mode: null, browser: null }

      const root = mk('div', { className: 'dshh-drop' })
      const title = mk('div', { className: 'dshh-drop-title', text: t.dropTitle })
      const area = mk('div', {
        className: 'dshh-drop-area', tabindex: '0', role: 'button', 'aria-label': t.dropHint, text: t.dropHint,
      })
      const inputRow = mk('div', { className: 'dshh-drop-row' })
      const input = mk('input', { className: 'dshh-drop-input', type: 'text', placeholder: t.dropPlaceholder })
      const previewBtn = mk('button', { className: 'dshh-btn', text: t.dropPreview })
      inputRow.append(input, previewBtn)

      const controls = mk('div', { className: 'dshh-drop-row dshh-drop-controls' })
      const rootSel = mk('select', { className: 'dshh-drop-root', 'aria-label': t.dropTargetRoot })
      const modeSel = mk('select', { className: 'dshh-drop-mode', 'aria-label': t.dropModeLink })
      controls.append(
        mk('label', { text: t.dropTargetRoot + ': ' }), rootSel,
        mk('label', { text: t.dropModeLabel + ': ' }), modeSel,
      )

      const card = mk('div', { className: 'dshh-drop-card' })
      const actionRow = mk('div', { className: 'dshh-drop-row dshh-drop-actions' })
      const applyBtn = mk('button', { className: 'dshh-btn dshh-btn-primary', text: t.dropApply })
      const cancelBtn = mk('button', { className: 'dshh-btn', text: t.dropCancel })
      actionRow.append(applyBtn, document.createTextNode(' '), cancelBtn)
      const msg = mk('div', { className: 'dshh-drop-msg' })

      root.append(title, area, inputRow, controls, card, actionRow, msg)
      controls.hidden = true
      card.hidden = true
      actionRow.hidden = true
      // 初始态就得禁用：renderPreview 只在有结果时跑，构造完到首次预览之间那段不能留个能点的空钮
      applyBtn.disabled = true

      function fillRoots(roots) {
        rootSel.replaceChildren(
          ...(roots ?? []).map(r => mk('option', { value: r.source, text: r.source })),
        )
      }
      fillRoots(deps.roots ?? [])

      function setSrc(v) { state.src = v; input.value = v }

      function renderPreview() {
        const p = state.preview
        if (!p) {
          card.hidden = true
          controls.hidden = true
          // 没预览时「应用」必须锁住：旧写法只靠 doApply 首行 `if (!state.preview) return`，
          // 按钮看上去可点、点了什么都不发生（真机上这被读成「功能坏了」）。
          actionRow.hidden = true
          applyBtn.disabled = true
          return
        }
        applyBtn.disabled = false
        card.hidden = false
        controls.hidden = false
        actionRow.hidden = false

        const kindLabel = { 'local-dir': t.dropKindDir, 'remote-url': t.dropKindUrl, archive: t.dropKindArchive }[p.kind] ?? p.kind
        const skills = (p.skills ?? []).map(s => {
          const verdict = s.audit?.verdict
          const findings = (s.audit?.findings ?? []).map(f => `${f.rule} ${f.message}`).join('; ')
          return mk('div', { className: 'dshh-drop-skill' }, [
            mk('span', { text: `${s.name} ` }),
            verdict ? mk('span', { className: 'dshh-verdict', 'data-v': verdict, text: verdict }) : mk('span', {}),
            findings ? mk('div', { className: 'dshh-drop-findings', text: findings }) : mk('span', {}),
          ])
        })
        const warns = (p.warnings ?? []).map(w => mk('li', { text: w }))
        const shadow = (p.placement ?? []).filter(x => !x.ok).map(x => mk('li', { text: `${x.targetSource}: ${x.reason}` }))

        card.replaceChildren(
          mk('div', { className: 'dshh-drop-kind', text: `${t.dropKindLabel}: ${kindLabel}` }),
          ...(skills.length ? skills : [mk('div', { className: 'dshh-drop-note', text: t.dropPreviewNote })]),
          warns.length || shadow.length
            ? mk('ul', { className: 'dshh-drop-warns' }, [...warns, ...shadow.map(s => mk('li', { text: `${t.dropShadowed}: ${txt(s.textContent)}` }))])
            : mk('span', {}),
        )

        // 方式：仅当预览允许 link 才启用「链接」
        const modes = p.modes ?? ['copy']
        modeSel.replaceChildren(
          mk('option', { value: 'link', text: t.dropModeLink, disabled: modes.includes('link') ? null : 'true' }),
          mk('option', { value: 'copy', text: t.dropModeCopy }),
        )
        state.mode = modes.includes('link') ? 'link' : 'copy'
        modeSel.value = state.mode
        if (!modes.includes('link')) {
          msg.textContent = t.dropLinkOnly
        } else {
          msg.textContent = ''
        }
        // 目标根：link 默认 user-dsh、copy 默认 user-agents；下拉用 preview 的 placement 来源填
        const rootOptions = (p.placement ?? []).map(x => x.targetSource)
        if (rootOptions.length > 0) fillRoots(rootOptions.map(source => ({ source })))
        const okSources = (p.placement ?? []).filter(x => x.ok).map(x => x.targetSource)
        const prefer = state.mode === 'link' ? 'user-dsh' : 'user-agents'
        state.targetSource = okSources.includes(prefer) ? prefer : (okSources[0] ?? rootOptions[0] ?? prefer)
        if ([...rootSel.options].some(o => o.value === state.targetSource)) rootSel.value = state.targetSource
      }

      async function doPreview() {
        const src = state.src || input.value
        if (!state.browser && !src) { msg.textContent = t.dropNoPath; return }
        state.busy = true
        msg.textContent = t.loading
        try {
          state.preview = state.browser
            ? await api.dropPreviewPost(state.browser)
            : await api.dropPreview(src)
          state.error = null
          renderPreview()
        } catch (error) {
          state.preview = null
          state.error = error.message
          msg.textContent = error.message
          renderPreview()
        } finally {
          state.busy = false
        }
      }

      async function doApply() {
        if (!state.preview) return
        const body = state.browser
          ? { ...state.browser, mode: 'copy', targetSource: rootSel.value || state.targetSource }
          : { src: state.src || input.value, mode: state.mode, targetSource: rootSel.value || state.targetSource }
        if ((state.preview.skills ?? []).some(s => s.audit?.verdict === 'warn')) {
          if (!window.confirm(t.dropAuditFail)) return
          body.confirm = true
        }
        applyBtn.disabled = true
        msg.textContent = t.loading
        try {
          const out = await api.dropApply(body)
          const installed = (out.results ?? []).filter(r => r.installed).length
          msg.textContent = installed > 0 ? t.dropApplied : (out.results?.[0]?.reason ?? t.dropNameConflict)
          await refresh()
          if (installed > 0) reset()
        } catch (error) {
          msg.textContent = error.message
        } finally {
          applyBtn.disabled = false
        }
      }

      function reset() {
        state.preview = null
        state.src = ''
        state.browser = null
        input.value = ''
        msg.textContent = ''
        renderPreview()
      }

      // 拖拽：捕获阶段，抢在别人前面拿到事件（paste-dock #3 教训）
      function onDragOver(e) {
        e.preventDefault()
        e.stopPropagation()
        e.stopImmediatePropagation?.()
        area.classList.add('dshh-drop-hot')
      }
      function onDragLeave() { area.classList.remove('dshh-drop-hot') }
      function onDrop(e) {
        e.preventDefault()
        e.stopPropagation()
        e.stopImmediatePropagation?.()
        area.classList.remove('dshh-drop-hot')
        const text = e.dataTransfer?.getData?.('text/plain') || ''
        const files = e.dataTransfer?.files
        if (text) {
          state.browser = null
          setSrc(text.trim())
          void doPreview()
          return
        }
        if (files && files.length > 0) void handleFiles(e.dataTransfer, files)
      }

      /** C/D：优先用 webkitGetAsEntry 拿目录树；zip 走 base64，其余整树读文本。 */
      async function handleFiles(dt, files) {
        state.busy = true
        msg.textContent = t.loading
        try {
          const first = files[0]
          const entry = typeof dt?.items?.[0]?.webkitGetAsEntry === 'function' ? dt.items[0].webkitGetAsEntry() : null
          const lower = (first.name ?? '').toLowerCase()
          if ((entry && entry.isFile) || (!entry && files.length === 1)) {
            if (!lower.endsWith('.zip')) { msg.textContent = t.dropFileTooLarge; return }
            const archive = await readBase64(first)
            if (archive.length > 1_400_000) { msg.textContent = t.dropFileTooLarge; return }
            state.browser = { archive }
            setSrc(first.name)
          } else if (entry && entry.isDirectory) {
            const collected = []
            await walkEntry(entry, `${entry.name}/`, collected)
            if (collected.length === 0 || !collected.some(f => f.name.toLowerCase().endsWith('skill.md'))) {
              msg.textContent = t.dropNoSkillMd
              return
            }
            const total = collected.reduce((sum, f) => sum + f.content.length, 0)
            if (collected.length > 512 || total > 900_000) { msg.textContent = t.dropFileTooLarge; return }
            state.browser = { files: collected }
            setSrc(entry.name)
          } else {
            msg.textContent = t.dropMultiRoot
            return
          }
          await doPreview()
        } catch (error) {
          msg.textContent = String(error?.message ?? error)
        } finally {
          state.busy = false
        }
      }

      area.addEventListener('dragenter', onDragOver, true)
      area.addEventListener('dragover', onDragOver, true)
      area.addEventListener('dragleave', onDragLeave, true)
      area.addEventListener('drop', onDrop, true)
      previewBtn.addEventListener('click', () => { setSrc(input.value); void doPreview() })
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); setSrc(input.value); void doPreview() } })
      modeSel.addEventListener('change', () => { state.mode = modeSel.value })
      applyBtn.addEventListener('click', () => { void doApply() })
      cancelBtn.addEventListener('click', reset)

      return {
        node: root,
        /**
         * 面板把 /list 的根清单递过来（rc.6）。空数组不写：否则一次旧服务端的回包就会
         * 把已经填好的下拉洗成空白，而那时用户已经在预览卡上了。
         */
        setRoots(roots) {
          if (!Array.isArray(roots) || roots.length === 0) return
          fillRoots(roots)
        },
      }
    }


    // ===== src/client/visual/tokens.js =====
    /**
     * dsh-skill-harbor — visual design system v2 tokens (0.9.80 slice).
     *
     * Independent implementation of the shared visual contract (the two repos
     * keep separate ladders and never share code): six-step type scale, spacing,
     * radii, elevation, motion and the card grid. Colours stay host aliases —
     * elevation is always `--dsw-alias-elevation-*` with a fallback inside
     * `var(...)`, never a bare hex/rgb literal.
     */

    const VISUAL = {
      type: { xs: '11px', sm: '12px', base: '13px', md: '15px', lg: '18px', xl: '24px' },
      line: { xs: '16px', sm: '18px', base: '20px', md: '22px', xl: '32px' },
      weight: { regular: 400, medium: 500, semibold: 600 },
      space: {
        2: '2px', 4: '4px', 6: '6px', 8: '8px', 12: '12px',
        16: '16px', 20: '20px', 24: '24px', 32: '32px',
      },
      radius: { sm: '8px', md: '12px', lg: '16px', pill: '999px' },
      elevation: {
        e1: 'var(--dsw-alias-elevation-1, 0 1px 2px rgba(15,23,42,.06), 0 1px 1px rgba(15,23,42,.04))',
        e2: 'var(--dsw-alias-elevation-2, 0 4px 12px rgba(15,23,42,.10), 0 1px 2px rgba(15,23,42,.06))',
        e3: 'var(--dsw-alias-elevation-3, 0 12px 32px rgba(15,23,42,.16), 0 2px 6px rgba(15,23,42,.08))',
      },
      motion: { hover: '120ms', enter: '180ms', progress: '200ms', reduce: '0ms', easing: 'cubic-bezier(.2,.8,.2,1)' },
      grid: { template: 'repeat(auto-fill, minmax(280px, 1fr))', minCard: '280px', gap: '12px' },
    };

    const VISUAL_RAW_COLOUR = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/;

    /**
     * Throw when a stylesheet carries a raw colour outside a `var(...)` fallback.
     * Fallbacks inside `var(--token, ...)` are the one legal host-token pattern.
     */
    function assertNoRawColor(css) {
      const withoutFallbacks = css.replace(/var\((?:[^()]|\([^()]*\))*\)/g, '');
      const hit = withoutFallbacks.match(VISUAL_RAW_COLOUR);
      if (hit) throw new Error('visual tokens contain a raw colour: ' + hit[0]);
      return css;
    }

    /**
     * Token declarations scoped by the plugin prefix, self-checked before return.
     */
    function tokenCss() {
      const declarations = [];
      for (const [key, value] of Object.entries(VISUAL.type)) declarations.push(`--dshh-v2-type-${key}:${value}`);
      for (const [key, value] of Object.entries(VISUAL.line)) declarations.push(`--dshh-v2-line-${key}:${value}`);
      for (const [key, value] of Object.entries(VISUAL.weight)) declarations.push(`--dshh-v2-weight-${key}:${value}`);
      for (const [key, value] of Object.entries(VISUAL.space)) declarations.push(`--dshh-v2-space-${key}:${value}`);
      for (const [key, value] of Object.entries(VISUAL.radius)) declarations.push(`--dshh-v2-radius-${key}:${value}`);
      for (const [key, value] of Object.entries(VISUAL.elevation)) declarations.push(`--dshh-v2-elevation-${key}:${value}`);
      for (const [key, value] of Object.entries(VISUAL.motion)) declarations.push(`--dshh-v2-motion-${key}:${value}`);
      declarations.push(`--dshh-v2-grid-template:${VISUAL.grid.template}`);
      declarations.push(`--dshh-v2-grid-min-card:${VISUAL.grid.minCard}`);
      declarations.push(`--dshh-v2-grid-gap:${VISUAL.grid.gap}`);
      return assertNoRawColor(':root{' + declarations.join(';') + '}');
    }


    // ===== src/client/visual/card.js =====
    /**
     * dsh-skill-harbor — visual card and grid (0.9.82 slice).
     *
     * Card vocabulary, whole-card click overlay (`::after`), the auto-fill grid
     * with container-query fallbacks, and the pure `columnsFor(width)` helper
     * (320/640/960 -> 1/2/3 columns). Independent JS implementation.
     */

    const GRID_TEMPLATE = VISUAL.grid.template;

    const CARD_METRICS = {
      paddingX: 16, paddingY: 14, gap: 6, lead: 36,
      radius: VISUAL.radius.md, minHeight: 132,
    };

    function cardHeight() {
      return CARD_METRICS.minHeight;
    }

    const CARD = {
      base: 'dshh_v2_card',
      clickable: 'dshh_v2_card_clickable',
      lead: 'dshh_v2_card_lead',
      title: 'dshh_v2_card_title',
      meta: 'dshh_v2_card_meta',
      desc: 'dshh_v2_card_desc',
      footer: 'dshh_v2_card_footer',
      link: 'dshh_v2_card_link',
      grid: 'dshh_v2_grid',
    };

    /** Container buckets: below 640 -> 1, 640..959 -> 2, 960+ -> 3 columns. */
    function columnsFor(width) {
      if (!Number.isFinite(width) || width < 640) return 1;
      if (width < 960) return 2;
      return 3;
    }

    function cardCss() {
      const v = VISUAL;
      const m = v.motion;
      const rules = [];
      const add = (selector, body) => { rules.push(`${selector}{${body}}`); };

      add(`.${CARD.base}`, [
        'box-sizing:border-box;position:relative;display:flex;flex-direction:column;gap:' + CARD_METRICS.gap + 'px',
        `padding:${CARD_METRICS.paddingY}px ${CARD_METRICS.paddingX}px;min-height:${CARD_METRICS.minHeight}px`,
        'border:1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.2));border-radius:' + CARD_METRICS.radius,
        'background:var(--dsw-alias-bg-layer-1, transparent);color:var(--dsw-alias-label-primary, inherit)',
        `transition:background-color ${m.hover} ${m.easing},box-shadow ${m.hover} ${m.easing},border-color ${m.hover} ${m.easing},opacity ${m.hover} ${m.easing}`,
      ].join(';') + ';');
      add(`.${CARD.base}:hover`, `background-color:var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.10));box-shadow:${v.elevation.e1};border-color:var(--dsw-alias-border-l2, rgba(127,127,127,.35))`);
      add(`.${CARD.base}:active`, 'background-color:var(--dsw-alias-bg-layer-2, rgba(127,127,127,.12));opacity:.94');
      add(`.${CARD.base}:focus-within`, 'outline:2px solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary, rgba(127,127,127,.6)));outline-offset:2px');
      add(`.${CARD.base}[disabled]`, 'opacity:.5;pointer-events:none');
      add(`.${CARD.clickable}`, 'cursor:pointer');
      add(`.${CARD.clickable}::after`, "content:'';position:absolute;inset:0;border-radius:inherit");
      add(`.${CARD.link}`, 'color:inherit;text-decoration:none');
      add(`.${CARD.link}::after`, "content:'';position:absolute;inset:0;border-radius:inherit");
      add(`.${CARD.link}:focus-visible`, 'outline:2px solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary, rgba(127,127,127,.6)));outline-offset:2px');
      add(`.${CARD.lead}`, `box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;flex:none;width:${CARD_METRICS.lead}px;height:${CARD_METRICS.lead}px;border-radius:${v.radius.md};background:var(--dsw-alias-bg-module-platform, rgba(127,127,127,.10));color:var(--dsw-alias-label-secondary, rgba(127,127,127,.9));font-size:${v.type.md};font-weight:${v.weight.semibold};line-height:${v.line.md};overflow:hidden`);
      add(`.${CARD.title}`, `margin:0;font-size:${v.type.md};font-weight:${v.weight.semibold};line-height:${v.line.md};color:var(--dsw-alias-label-primary, inherit);overflow:hidden;text-overflow:ellipsis;white-space:nowrap`);
      add(`.${CARD.meta}`, `margin:0;display:flex;align-items:center;gap:${v.space[6]};font-size:${v.type.sm};line-height:${v.line.sm};color:var(--dsw-alias-label-tertiary, rgba(127,127,127,.8));min-width:0`);
      add(`.${CARD.desc}`, `margin:0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:${v.type.base};line-height:${v.line.base};color:var(--dsw-alias-label-secondary, rgba(127,127,127,.9))`);
      add(`.${CARD.footer}`, `display:flex;align-items:center;gap:${v.space[8]};margin-top:auto;padding-top:${v.space[4]};min-width:0`);
      add(`.${CARD.grid}`, `box-sizing:border-box;display:grid;grid-template-columns:${GRID_TEMPLATE};gap:${v.grid.gap};min-width:0`);
      rules.push(`@container (max-width:959px){.${CARD.grid}{grid-template-columns:repeat(2,minmax(0,1fr))}}`);
      rules.push(`@container (max-width:639px){.${CARD.grid}{grid-template-columns:1fr}}`);
      rules.push(`@supports not (container-type:inline-size){@media (max-width:959px){.${CARD.grid}{grid-template-columns:repeat(2,minmax(0,1fr))}}@media (max-width:639px){.${CARD.grid}{grid-template-columns:1fr}}}`);
      return assertNoRawColor(rules.join('\n'));
    }

    const CARD_CSS = cardCss();


    // ===== src/client/visual/skin-market-grid.js =====
    /**
     * dsh-skill-harbor — market grid contract (0.9.95 slice).
     *
     * The market list used to be a grid itself while also hosting a grid child, so the
     * inner grid landed in the outer grid's first column and every card collapsed to
     * roughly 160px. The fix takes the outer list out of the grid and gives the inner
     * grid a responsive 4/3/2/1 ladder with an `@supports` fallback for hosts without
     * container queries.
     *
     * Split out of `skin-market.js` (0.9.87 slice) so this change has its own source
     * file to mirror: the ladder is strictly one src file per version.
     */

    /**
     * Grid rules for the market and the installed ledger.
     * @param {{ SKIN_MARKET: Record<string, string>, v: any }} ctx
     * @returns {{ base: string[], queries: string[] }} base rules go with the list/card
     *   rules, queries go after them so the breakpoints win the cascade.
     */
    function marketGridRules({ SKIN_MARKET: S, v }) {
      const grid = `.${S.grid}, .${S.root} .dshh-market-installs.${S.grid}`;
      const base = [
        `.${S.root} .dshh-market-list{display:block;width:100%;min-width:0}`,
        `${grid}{display:grid;width:100%;grid-template-columns:repeat(4,minmax(0,1fr));gap:${v.grid.gap};min-width:0}`,
      ];
      const queries = [
        `@container (max-width:1199px){${grid}{grid-template-columns:repeat(3,minmax(0,1fr))}}`,
        `@container (max-width:899px){${grid}{grid-template-columns:repeat(2,minmax(0,1fr))}}`,
        `@container (max-width:599px){${grid}{grid-template-columns:1fr}}`,
        `@supports not (container-type:inline-size){@media (max-width:1199px){${grid}{grid-template-columns:repeat(3,minmax(0,1fr))}}@media (max-width:899px){${grid}{grid-template-columns:repeat(2,minmax(0,1fr))}}@media (max-width:599px){${grid}{grid-template-columns:1fr}}}`,
      ];
      return { base, queries };
    }


    // ===== src/client/visual/skin-market-i18n.js =====
    /**
     * dsh-skill-harbor — skill market copy localization (0.9.96 slice).
     *
     * Pure helper: no DOM, no imports. An entry may carry an optional
     * `i18n: { [locale]: { displayName?, name?, description?, tags? } }` map.
     * Missing, blank or malformed fields fall back to the entry's top-level copy
     * independently; nothing is machine-translated at runtime.
     *
     * `name` always stays the stable package id. The translated title lives in
     * `displayName` (bucket.displayName first, then bucket.name).
     */

    function skinMarketI18nTag(value) {
      return typeof value === 'string' ? value.trim().replace(/_/g, '-').toLowerCase() : '';
    }

    function skinMarketI18nText(value) {
      return typeof value === 'string' && value.trim() !== '' ? value.trim() : '';
    }

    function skinMarketI18nTags(value) {
      if (!Array.isArray(value)) return null;
      const tags = [];
      for (const item of value) {
        if (typeof item !== 'string' || item.trim() === '') continue;
        tags.push(item.trim());
      }
      return tags.length > 0 ? tags : null;
    }

    /** Exact tag, then its base language, then any regional variant when only a base was asked for. */
    function skinMarketI18nBucket(i18n, lang) {
      if (i18n === null || typeof i18n !== 'object' || Array.isArray(i18n)) return null;
      const tag = skinMarketI18nTag(lang);
      if (tag === '') return null;
      const keys = Object.keys(i18n);
      const base = tag.split('-')[0] ?? tag;
      const wanted = tag === base ? [base] : [tag, base];
      for (const candidate of wanted) {
        const hit = keys.find((key) => key.toLowerCase() === candidate);
        if (hit !== undefined) return i18n[hit];
      }
      if (tag === base) {
        const hit = keys.find((key) => key.toLowerCase().split('-')[0] === base);
        if (hit !== undefined) return i18n[hit];
      }
      return null;
    }

    /**
     * Resolve one market entry's display copy for a UI language.
     * @param {object} entry raw or already aggregated catalog entry
     * @param {string} lang UI locale tag (zh, en, ja, zh-CN, …)
     * @returns {object} shallow copy with displayName/description/tags resolved + `localized` flag
     */
    function pickLocalized(entry, lang) {
      const base = entry !== null && typeof entry === 'object' ? entry : {};
      const rawBucket = skinMarketI18nBucket(base.i18n, lang);
      const bucket = rawBucket !== null && typeof rawBucket === 'object' && !Array.isArray(rawBucket) ? rawBucket : null;
      const bucketDisplay = bucket ? (skinMarketI18nText(bucket.displayName) || skinMarketI18nText(bucket.name)) : '';
      const bucketDescription = bucket ? skinMarketI18nText(bucket.description) : '';
      const bucketTags = bucket ? skinMarketI18nTags(bucket.tags) : null;
      const baseDisplay = skinMarketI18nText(base.displayName) || skinMarketI18nText(base.name);
      const baseDescription = typeof base.description === 'string' ? base.description : '';
      const baseTags = Array.isArray(base.tags) ? base.tags.slice() : [];
      return {
        ...base,
        displayName: bucketDisplay || baseDisplay,
        description: bucketDescription || baseDescription,
        tags: bucketTags ?? baseTags,
        localized: Boolean(bucketDisplay || bucketDescription || bucketTags),
      };
    }


    // ===== src/client/visual/skin-market.js =====
    /**
     * dsh-skill-harbor — skill market skin (0.9.87 slice).
     *
     * Card grid for the market: header count + sort segment, category pills, 3/2/1
     * column grid, cards with a letter block / 15-600 name / badges / 2-line
     * description / install button / 4px progress. Progress values clamp to 0-100
     * and update only the card they belong to. Loading/error/empty branches are
     * explicit.
     */

    const SKIN_MARKET_STYLE_ID = 'dshh-v2-skin-market-style';

    const SKIN_MARKET = {
      root: 'dshh_v2_market',
      head: 'dshh_v2_market_head',
      count: 'dshh_v2_market_count',
      sort: 'dshh_v2_market_sort',
      chips: 'dshh_v2_market_chips',
      chip: 'dshh_v2_market_chip',
      grid: 'dshh_v2_market_grid',
      card: 'dshh_v2_market_card',
      letter: 'dshh_v2_market_letter',
      name: 'dshh_v2_market_name',
      meta: 'dshh_v2_market_meta',
      badges: 'dshh_v2_market_badges',
      desc: 'dshh_v2_market_desc',
      install: 'dshh_v2_market_install',
      actions: 'dshh_v2_market_actions',
      detail: 'dshh_v2_market_detail',
      state: 'dshh_v2_market_state',
      stateText: 'dshh_v2_market_state_text',
      skeleton: 'dshh_v2_market_skeleton',
      progress: 'dshh_v2_market_progress',
      bar: 'dshh_v2_market_bar',
      empty: 'dshh_v2_market_empty',
    };

    const MARKET_VIEW_STATES = ['loading', 'error', 'empty', 'ready'];
    const MARKET_SORTS = ['name', 'source', 'audit'];

    function skinMarketText(value) {
      return typeof value === 'string' ? value.trim() : '';
    }

    function marketViewState(state = {}) {
      const entries = Array.isArray(state.entries) ? state.entries : [];
      if (state.loading === true && entries.length === 0) return 'loading';
      if (state.error !== null && state.error !== undefined && state.error !== '' && entries.length === 0) return 'error';
      if (entries.length === 0) return 'empty';
      return 'ready';
    }

    /** Clamp a progress value to an integer 0..100 (bad input becomes 0). */
    function clampProgress(value) {
      if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
      return Math.min(100, Math.max(0, Math.round(value)));
    }

    function letterOf(entry) {
      const name = skinMarketText(entry?.displayName) || skinMarketText(entry?.name) || '?';
      return name.slice(0, 1).toUpperCase();
    }

    function sortEntries(entries, sortKey = 'name', direction = 'asc') {
      const list = Array.isArray(entries) ? entries.slice() : [];
      const key = MARKET_SORTS.includes(sortKey) ? sortKey : 'name';
      const sign = direction === 'desc' ? -1 : 1;
      const valueOf = (entry) => {
        if (key === 'source') return skinMarketText(entry?.sourceLabel) || skinMarketText(entry?.sourceId);
        if (key === 'audit') return skinMarketText(entry?.auditVerdict);
        return skinMarketText(entry?.displayName) || skinMarketText(entry?.name);
      };
      return list.sort((a, b) => sign * valueOf(a).localeCompare(valueOf(b)));
    }

    /** Category pill models: one per source, with the count of entries. */
    function categoryChips(entries) {
      const counts = new Map();
      for (const entry of Array.isArray(entries) ? entries : []) {
        const key = skinMarketText(entry?.sourceId) || 'all';
        const label = skinMarketText(entry?.sourceLabel) || key;
        const current = counts.get(key);
        if (current) current.count += 1;
        else counts.set(key, { key, label, count: 1 });
      }
      return [...counts.values()];
    }

    function skinMarketMk(doc, tag, className, textValue) {
      const node = doc.createElement(tag);
      if (className) node.className = className;
      if (textValue !== undefined) node.textContent = String(textValue);
      return node;
    }

    function renderMarketHeader(doc, options = {}) {
      const head = skinMarketMk(doc, 'div', SKIN_MARKET.head);
      const count = skinMarketMk(doc, 'span', SKIN_MARKET.count, String(options.count ?? 0));
      count.setAttribute('data-count', String(options.count ?? 0));
      head.append(count);
      const sort = skinMarketMk(doc, 'select', SKIN_MARKET.sort);
      sort.setAttribute('aria-label', options.sortLabel ?? 'sort');
      for (const key of MARKET_SORTS) {
        const label = options.sortLabels?.[key] ?? key;
        const option = skinMarketMk(doc, 'option', '', label);
        option.setAttribute('value', key);
        if (key === (options.sortKey ?? 'name')) option.setAttribute('selected', 'selected');
        sort.append(option);
      }
      sort.addEventListener?.('change', () => {
        const key = sort.value ?? sort.options?.[sort.selectedIndex]?.value ?? 'name';
        options.onSort?.(key, options.direction ?? 'asc');
      });
      head.append(sort);
      return head;
    }

    function renderCategoryRow(doc, options = {}) {
      const row = skinMarketMk(doc, 'div', SKIN_MARKET.chips);
      const active = options.active ?? 'all';
      const chips = [{ key: 'all', label: options.allLabel ?? 'all', count: options.total ?? 0 }, ...(options.chips ?? [])];
      for (const chip of chips) {
        const node = skinMarketMk(doc, 'button', SKIN_MARKET.chip);
        node.setAttribute('type', 'button');
        node.setAttribute('aria-pressed', chip.key === active ? 'true' : 'false');
        node.setAttribute('data-chip', chip.key);
        node.textContent = `${chip.label} (${chip.count})`;
        node.addEventListener?.('click', () => { options.onPick?.(chip.key); });
        row.append(node);
      }
      return row;
    }

    function skinMarketCardBadge(doc, label, tone) {
      const badge = skinMarketMk(doc, 'span', 'dshh_v2_market_badge');
      badge.setAttribute('data-tone', tone ?? 'idle');
      badge.textContent = label;
      return badge;
    }

    function renderMarketCards(doc, entries, handlers = {}) {
      const grid = skinMarketMk(doc, 'div', SKIN_MARKET.grid);
      for (const rawEntry of Array.isArray(entries) ? entries : []) {
        const entry = pickLocalized(rawEntry, handlers.lang ?? 'zh');
        const letter = skinMarketMk(doc, 'span', SKIN_MARKET.letter, letterOf(entry));
        letter.setAttribute('aria-hidden', 'true');
        const card = skinMarketMk(doc, 'div', SKIN_MARKET.card);
        card.setAttribute('data-id', skinMarketText(entry?.id) || skinMarketText(entry?.name));
        card.setAttribute('data-letter', letterOf(entry));
        card.append(letter);
        const name = skinMarketMk(doc, 'strong', SKIN_MARKET.name, skinMarketText(entry?.displayName) || skinMarketText(entry?.name));
        card.append(name);
        card.append(skinMarketMk(doc, 'span', SKIN_MARKET.meta, [skinMarketText(entry?.name), skinMarketText(entry?.sourceLabel)].filter(Boolean).join(' @ ')));
        const badges = skinMarketMk(doc, 'div', SKIN_MARKET.badges);
        const verdict = skinMarketText(entry?.auditVerdict);
        if (verdict !== '') badges.append(skinMarketCardBadge(doc, verdict, verdict === 'allow' ? 'ok' : verdict === 'block' ? 'err' : 'warn'));
        if (entry?.installed) badges.append(skinMarketCardBadge(doc, entry.installed.stale === true ? 'update' : 'installed', entry.installed.stale === true ? 'warn' : 'ok'));
        card.append(badges);
        card.append(skinMarketMk(doc, 'p', SKIN_MARKET.desc, skinMarketText(entry?.description)));
        const install = skinMarketMk(doc, 'button', SKIN_MARKET.install, handlers.installLabel ?? '预览安装');
        install.setAttribute('type', 'button');
        install.setAttribute('data-installable', entry?.installed ? 'false' : 'true');
        if (entry?.installed) install.setAttribute('disabled', 'disabled');
        install.addEventListener?.('click', () => { handlers.preview?.(skinMarketText(entry?.id) || skinMarketText(entry?.name)); });
        card.append(install);
        const progress = skinMarketMk(doc, 'div', SKIN_MARKET.progress);
        progress.setAttribute('role', 'progressbar');
        progress.setAttribute('aria-valuemin', '0');
        progress.setAttribute('aria-valuemax', '100');
        const start = clampProgress(entry?.progress ?? 0);
        progress.setAttribute('aria-valuenow', String(start));
        const bar = skinMarketMk(doc, 'div', SKIN_MARKET.bar);
        bar.setAttribute('data-role', 'progress-bar');
        bar.style = bar.style ?? {};
        bar.style.width = `${start}%`;
        progress.append(bar);
        card.append(progress);
        grid.append(card);
      }
      return grid;
    }

    /** Update only the progress bar inside one card; returns the clamped value. */
    function updateCardProgress(card, value) {
      const clamped = clampProgress(value);
      if (card === null || card === undefined) return clamped;
      card.setAttribute?.('data-progress', String(clamped));
      const bar = skinMarketFindBar(card);
      if (bar !== null && bar !== undefined) {
        bar.style = bar.style ?? {};
        bar.style.width = `${clamped}%`;
        if (bar.setAttribute) bar.setAttribute('aria-valuenow', String(clamped));
      }
      return clamped;
    }

    function skinMarketFindBar(node) {
      if (node === null || node === undefined) return null;
      if (node.getAttribute?.('data-role') === 'progress-bar') return node;
      for (const child of node.children ?? []) {
        const found = skinMarketFindBar(child);
        if (found !== null) return found;
      }
      return null;
    }

    function renderMarketView(doc, state = {}, handlers = {}) {
      const kind = marketViewState(state);
      if (kind !== 'ready') {
        const box = skinMarketMk(doc, 'div', SKIN_MARKET.empty);
        box.setAttribute('data-state', kind);
        if (kind === 'loading') box.textContent = handlers.loadingLabel ?? '…';
        else if (kind === 'error') box.textContent = skinMarketText(state.error);
        else box.textContent = handlers.emptyLabel ?? '—';
        return box;
      }
      return renderMarketCards(doc, state.entries, handlers);
    }

    function marketSkinCss() {
      const v = VISUAL;
      const m = v.motion;
      const rules = [];
      const add = (selector, body) => { rules.push(`${selector}{${body}}`); };
      add(`.${SKIN_MARKET.root}`, 'box-sizing:border-box;min-width:0;width:100%;display:flex;flex-direction:column;gap:12px;container-type:inline-size');
      add(`.${SKIN_MARKET.head}`, `display:flex;align-items:center;gap:${v.space[8]};min-width:0`);
      add(`.${SKIN_MARKET.count}`, `font-size:${v.type.sm};font-weight:${v.weight.medium};line-height:${v.line.sm};color:var(--dsw-alias-label-secondary, rgba(127,127,127,.9))`);
      add(`.${SKIN_MARKET.sort}`, `box-sizing:border-box;height:28px;padding:0 ${v.space[8]};border:1px solid var(--dsw-alias-border-l2, rgba(127,127,127,.35));border-radius:${v.radius.sm};background:var(--dsw-alias-bg-layer-2, rgba(127,127,127,.06));color:var(--dsw-alias-label-primary, inherit);font:inherit;font-size:${v.type.sm}`);
      add(`.${SKIN_MARKET.chips}`, `display:flex;flex-wrap:wrap;align-items:center;gap:${v.space[6]};min-width:0`);
      add(`.${SKIN_MARKET.chip}`, `box-sizing:border-box;display:inline-flex;align-items:center;height:24px;padding:0 ${v.space[8]};border:1px solid var(--dsw-alias-border-l2, rgba(127,127,127,.35));border-radius:${v.radius.pill};background:var(--dsw-alias-bg-layer-2, rgba(127,127,127,.06));color:var(--dsw-alias-label-secondary, rgba(127,127,127,.9));font:inherit;font-size:${v.type.sm};line-height:${v.line.sm};cursor:pointer;white-space:nowrap;transition:background-color ${m.hover} ${m.easing},box-shadow ${m.hover} ${m.easing}`);
      add(`.${SKIN_MARKET.chip}:hover`, 'background-color:var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.10))');
      add(`.${SKIN_MARKET.chip}[aria-pressed='true']`, 'color:var(--dsw-alias-label-primary, inherit);font-weight:' + v.weight.semibold + ';box-shadow:inset 0 0 0 1px var(--dsw-alias-button-ghost-active-border, transparent)');
      add(`.${SKIN_MARKET.chip}:focus-visible`, 'outline:2px solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary, rgba(127,127,127,.6)));outline-offset:2px');
      const gridRules = marketGridRules({ SKIN_MARKET, v });
      rules.push(...gridRules.base);
      add(`.${SKIN_MARKET.root} .dshh-market-row, .${SKIN_MARKET.card}`, [
        'box-sizing:border-box;position:relative;display:grid;grid-template-columns:36px minmax(0,1fr);column-gap:12px;row-gap:8px;grid-template-rows:auto auto auto auto minmax(0,1fr) auto',
        `min-height:${cardHeight()}px;padding:${CARD_METRICS.paddingY}px ${CARD_METRICS.paddingX}px;border:1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.2));border-radius:${CARD_METRICS.radius};background:var(--dsw-alias-bg-layer-1, transparent)`,

        `transition:background-color ${m.hover} ${m.easing},box-shadow ${m.hover} ${m.easing},border-color ${m.hover} ${m.easing}`,
      ].join(';') + ';');
      add(`.${SKIN_MARKET.root} .dshh-market-row:hover, .${SKIN_MARKET.card}:hover`, `background-color:var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.10));box-shadow:${v.elevation.e1};border-color:var(--dsw-alias-border-l2, rgba(127,127,127,.35))`);
      add(`.${SKIN_MARKET.root} .dshh-market-row::before`, `content:attr(data-letter);grid-column:1;grid-row:1 / span 2;align-self:start;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;flex:none;width:36px;height:36px;border-radius:${v.radius.md};background:var(--dsw-alias-bg-module-platform, rgba(127,127,127,.10));color:var(--dsw-alias-label-secondary, rgba(127,127,127,.9));font-size:${v.type.md};font-weight:${v.weight.semibold};line-height:${v.line.md}`);
      add(`.${SKIN_MARKET.letter}`, `box-sizing:border-box;grid-column:1;grid-row:1 / span 2;align-self:start;display:inline-flex;align-items:center;justify-content:center;flex:none;width:36px;height:36px;border-radius:${v.radius.md};background:var(--dsw-alias-bg-module-platform, rgba(127,127,127,.10));color:var(--dsw-alias-label-secondary, rgba(127,127,127,.9));font-size:${v.type.md};font-weight:${v.weight.semibold};line-height:${v.line.md}`);
      add(`.${SKIN_MARKET.root} .dshh-market-name strong, .${SKIN_MARKET.name}`, `grid-column:2;grid-row:1;align-self:end;margin:0;font-size:${v.type.md};font-weight:${v.weight.semibold};line-height:${v.line.md};color:var(--dsw-alias-label-primary, inherit);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%`);
      add(`.${SKIN_MARKET.meta}`, `grid-column:2;grid-row:2;align-self:start;font-size:${v.type.sm};line-height:${v.line.sm};color:var(--dsw-alias-label-tertiary, rgba(127,127,127,.8));min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%`);
      add(`.${SKIN_MARKET.root} .dshh-market-badges, .${SKIN_MARKET.badges}`, `grid-column:1/-1;grid-row:4;display:flex;flex-wrap:wrap;align-items:center;gap:${v.space[4]}`);
      add(`.${SKIN_MARKET.root} .dshh-market-desc, .${SKIN_MARKET.desc}`, `grid-column:1/-1;grid-row:3;margin:0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:${v.type.base};line-height:${v.line.base};color:var(--dsw-alias-label-secondary, rgba(127,127,127,.9))`);
      add(`.${SKIN_MARKET.install}`, `box-sizing:border-box;grid-column:1/-1;grid-row:5;align-self:end;justify-self:start;height:32px;padding:0 ${v.space[12]};border:1px solid transparent;border-radius:${v.radius.sm};background:var(--dsw-alias-brand-primary, rgba(64,158,255,.92));color:var(--dsw-alias-label-on-color, var(--dsw-alias-bg-base, #fff));font:inherit;font-size:${v.type.sm};font-weight:${v.weight.medium};cursor:pointer;transition:background-color ${m.hover} ${m.easing},opacity ${m.hover} ${m.easing}`);
      add(`.${SKIN_MARKET.install}[disabled]`, 'opacity:.5;cursor:not-allowed');
      add(`.${SKIN_MARKET.actions}`, `grid-column:1/-1;grid-row:5;align-self:end;display:flex;align-items:center;gap:${v.space[8]};margin-top:0;padding-top:${v.space[4]};min-width:0`);
      add(`.${SKIN_MARKET.detail}`, `box-sizing:border-box;height:32px;padding:0 ${v.space[12]};border:1px solid transparent;border-radius:${v.radius.sm};background:transparent;color:var(--dsw-alias-label-primary, inherit);font:inherit;font-size:${v.type.sm};font-weight:${v.weight.medium};cursor:pointer;transition:background-color ${m.hover} ${m.easing}`);
      add(`.${SKIN_MARKET.detail}:hover`, 'background-color:var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.10))');
      add(`.${SKIN_MARKET.detail}:focus-visible`, 'outline:2px solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary, rgba(127,127,127,.6)));outline-offset:2px');
      add(`.${SKIN_MARKET.install}:focus-visible`, 'outline:2px solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary, rgba(127,127,127,.6)));outline-offset:2px');
      add(`.${SKIN_MARKET.state}`, `grid-column:1/-1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${v.space[8]};min-width:0`);
      add(`.${SKIN_MARKET.state}[data-state='loading']`, 'align-items:stretch');
      add(`.${SKIN_MARKET.root} .dshh-market-installs > .dshh-dup-heading`, 'grid-column:1/-1');
      add(`.${SKIN_MARKET.stateText}`, 'margin:0;text-align:center');
      add(`.${SKIN_MARKET.skeleton}`, `height:${cardHeight()}px;min-height:${cardHeight()}px;max-height:${cardHeight()}px;background:var(--dsw-alias-bg-module-platform, rgba(127,127,127,.08));pointer-events:none`);
      add(`.${SKIN_MARKET.progress}`, `box-sizing:border-box;grid-column:1/-1;grid-row:6;width:100%;height:4px;border-radius:${v.radius.pill};background:var(--dsw-alias-bg-module-platform, rgba(127,127,127,.12));overflow:hidden`);
      add(`.${SKIN_MARKET.bar}`, `box-sizing:border-box;height:4px;border-radius:${v.radius.pill};background:var(--dsw-alias-brand-primary, rgba(64,158,255,.92));transition:width ${m.progress} ${m.easing}`);
      add(`.${SKIN_MARKET.root} .dshh-mkt-bar`, `height:4px;border-radius:${v.radius.pill};transition:width ${m.progress} ${m.easing}`);
      add(`.${SKIN_MARKET.empty}`, `box-sizing:border-box;padding:${v.space[24]} ${v.space[12]};text-align:center;font-size:${v.type.sm};line-height:${v.line.sm};color:var(--dsw-alias-label-tertiary, rgba(127,127,127,.8))`);
      rules.push(...gridRules.queries);
      rules.push(`@media (prefers-reduced-motion:reduce){.${SKIN_MARKET.bar}, .${SKIN_MARKET.root} .dshh-mkt-bar{transition-duration:${m.reduce}}}`);
      return assertNoRawColor(rules.join('\n'));
    }

    const MARKET_SKIN_CSS = marketSkinCss();

    const injected = new WeakMap();

    function injectSkinMarketStyles(doc) {
      const host = doc ?? (typeof document !== 'undefined' ? document : undefined);
      if (host === undefined || host === null || typeof host.createElement !== 'function' || !host.head) return () => {};
      let live = injected.get(host);
      if (live === undefined) {
        const node = host.createElement('style');
        node.id = SKIN_MARKET_STYLE_ID;
        node.textContent = marketSkinCss();
        host.head.append(node);
        live = { node, refs: 0 };
        injected.set(host, live);
      }
      const record = live;
      record.refs += 1;
      let released = false;
      return () => {
        if (released) return;
        released = true;
        record.refs -= 1;
        if (record.refs > 0) return;
        injected.delete(host);
        try {
          const parent = record.node.parentNode;
          if (parent && typeof parent.removeChild === 'function') parent.removeChild(record.node);
        } catch { /* document gone */ }
      };
    }


    // ===== src/client/market-view.js =====
    /*!
     * 市场视图（0.9.67 切片）。
     *
     * 市场页此前把「筛选 → 网格 → 安装进度」三件事糊在一个 DOM 构造函数里，
     * 于是两处假信号没有边界可测：目录为空时看着像「加载完成」，安装失败时
     * 预览表单被整块抹掉、用户填的东西跟着没了。这一片只做视图契约：
     *
     * 1. **空目录是空目录**：`gridModel` 给出 `empty` 与一句可读的说明，
     *    绝不让空数组自己渲染成一片空白。
     * 2. **失败保表单**：`installPhase` 在 failed / cancelled 时给出
     *    `keepForm: true`，调用方据此保留预览表单；只有成功才允许收起。
     * 3. **进度是模型**：`installPhase` 算出 0..1 的比例与文案，DOM 只负责画。
     *
     * 数据仍走 `market.js`（`createMarketSection`），本模块不发起任何请求。
     */

    const MARKET_VIEW_CLASS = {
      grid: 'dshh-mkt-grid',
      card: 'dshh-mkt-card',
      name: 'dshh-mkt-name',
      meta: 'dshh-mkt-meta',
      desc: 'dshh-mkt-desc',
      badges: 'dshh-mkt-badges',
      empty: 'dshh-mkt-empty',
      progress: 'dshh-mkt-progress',
      bar: 'dshh-mkt-bar',
      phase: 'dshh-mkt-phase',
    }

    const INSTALL_PHASES = ['idle', 'running', 'done', 'failed', 'cancelled']

    function marketViewText(value) {
      return typeof value === 'string' ? value.trim() : ''
    }

    /** 一个条目的可搜文本：展示名、包名、描述、来源标签。 */
    function marketViewHaystack(entry) {
      return [entry?.displayName, entry?.name, entry?.description, entry?.sourceLabel]
        .map(marketViewText)
        .join(' ')
        .toLowerCase()
    }

    /**
     * 搜索 + 来源筛选。查询是大小写无关的子串匹配；来源选 `all`（或缺省）不过滤。
     * 输入不是数组时返回空数组——视图不该因为一次坏数据整页崩掉。
     */
    function filterEntries(entries, options = {}) {
      const list = Array.isArray(entries) ? entries : []
      const query = marketViewText(options.query).toLowerCase()
      const source = marketViewText(options.source)
      return list.filter(entry => {
        if (source !== '' && source !== 'all' && marketViewText(entry?.sourceId) !== source) return false
        if (query !== '' && !marketViewHaystack(entry).includes(query)) return false
        return true
      })
    }

    /** 一张卡片的模型：名称、副标题、描述、徽章、安装标记。 */
    function cardModel(entry) {
      const badges = []
      const verdict = marketViewText(entry?.auditVerdict)
      if (verdict !== '') badges.push({ tone: marketViewVerdictTone(verdict), text: verdict })
      if (entry?.nameValid === false) badges.push({ tone: 'unknown', text: 'name!' })
      if (typeof entry?.multiSource === 'number' && entry.multiSource > 1) {
        badges.push({ tone: 'plain', text: `×${entry.multiSource}` })
      }
      if (typeof entry?.bytes === 'number') badges.push({ tone: 'plain', text: `${Math.ceil(entry.bytes / 1024)}KB` })
      const installed = entry?.installed ? (entry.installed.stale === true ? 'stale' : 'fresh') : 'no'
      if (installed === 'fresh') badges.push({ tone: 'ok', text: 'installed' })
      else if (installed === 'stale') badges.push({ tone: 'warn', text: 'update' })
      const version = marketViewText(entry?.version)
      const license = marketViewText(entry?.license)
      const source = marketViewText(entry?.source)
      const sourceLabel = marketViewText(entry?.sourceLabel)
      const pkgName = marketViewText(entry?.name)
      const metaParts = [pkgName && sourceLabel ? `${pkgName} @ ${sourceLabel}` : (pkgName || sourceLabel)]
      if (version !== '') metaParts.push(version)
      if (license !== '') metaParts.push(license)
      if (source !== '' && source !== sourceLabel) metaParts.push(source)
      return {
        id: marketViewText(entry?.id) || pkgName,
        name: marketViewText(entry?.displayName) || pkgName,
        meta: metaParts.filter(Boolean).join(' · '),
        desc: marketViewText(entry?.description),
        pending: entry?.pending === true,
        version,
        license,
        source,
        badges,
        installed,
        installable: installed === 'no',
      }
    }

    function marketViewVerdictTone(verdict) {
      const word = verdict.toLowerCase()
      if (word === 'allow' || word === 'ok' || word === 'pass') return 'ok'
      if (word === 'review' || word === 'warn') return 'warn'
      if (word === 'block' || word === 'deny' || word === 'reject') return 'error'
      return 'unknown'
    }

    /**
     * 网格模型：卡片 + 空态标记。`empty` 只在目录真的没有条目时为真；
     * 加载中 / 出错由调用方另行处理，不被伪装成空目录。
     */
    function gridModel(state = {}) {
      const cards = filterEntries(state.entries, { query: state.query, source: state.source }).map(cardModel)
      const total = Array.isArray(state.entries) ? state.entries.length : 0
      const filtered = total > 0 && cards.length === 0
      return {
        cards,
        empty: total === 0,
        filteredEmpty: filtered,
        kind: total === 0 ? 'empty' : filtered ? 'filtered-empty' : 'ready',
        emptyText: filtered ? '没有匹配的技能' : '市场目录为空',
      }
    }

    /**
     * 安装进度模型。`job.progress` 是 0..1 的比例（后端已在范围内），
     * 越界值一律夹回，未知状态归 `idle`。
     * failed / cancelled 时 `keepForm: true`：预览表单必须留着，用户不必重填。
     */
    function installPhase(job) {
      if (job === null || job === undefined) {
        return { phase: 'idle', ratio: 0, label: '', keepForm: false }
      }
      const raw = marketViewText(job.state ?? job.phase ?? job.status).toLowerCase()
      const phase = INSTALL_PHASES.includes(raw) ? raw : (job.done === true ? 'done' : (job.failed === true ? 'failed' : 'unknown'))
      const num = typeof job.progress === 'number' && Number.isFinite(job.progress) ? job.progress : 0
      const ratio = Math.min(1, Math.max(0, num))
      const label = phase === 'running'
        ? `${Math.round(ratio * 100)}%`
        : phase === 'done' ? '已安装' : phase === 'failed' ? '安装失败' : phase === 'cancelled' ? '已取消' : phase === 'unknown' ? '状态未知' : ''
      return {
        phase,
        ratio,
        label,
        keepForm: phase === 'failed' || phase === 'cancelled' || phase === 'unknown',
        retryable: phase === 'failed' || phase === 'cancelled' || phase === 'unknown',
      }
    }

    function marketViewMk(doc, tag, props = {}, ...children) {
      const el = doc.createElement(tag)
      for (const [key, value] of Object.entries(props)) {
        if (value === undefined || value === null || value === false) continue
        if (key === 'className') el.className = String(value)
        else if (key === 'text') el.textContent = String(value)
        else if (key.startsWith('on') && typeof value === 'function') el.addEventListener?.(key.slice(2).toLowerCase(), value)
        else el.setAttribute?.(key, String(value))
      }
      for (const child of children.flat(Infinity)) if (child) el.appendChild(child)
      return el
    }

    /** 网格 DOM：空态一句话，否则一张一张卡片。 */
    function renderMarketGrid(doc, model, handlers = {}) {
      const cards = Array.isArray(model?.cards) ? model.cards : []
      if (cards.length === 0) {
        return marketViewMk(doc, 'div', { className: MARKET_VIEW_CLASS.empty, 'data-state': 'empty', text: marketViewText(model?.emptyText) || '市场目录为空' })
      }
      const grid = marketViewMk(doc, 'div', { className: MARKET_VIEW_CLASS.grid })
      for (const card of cards) {
        const badges = marketViewMk(doc, 'div', { className: MARKET_VIEW_CLASS.badges },
          card.badges.map(b => marketViewMk(doc, 'span', { className: `dshh-state dshh-state-${b.tone}`, text: b.text })))
        const install = marketViewMk(doc, 'button', {
          className: 'dshh-btn dshh-btn-primary',
          text: card.installable ? '预览安装' : '已安装',
          disabled: card.installable ? undefined : 'disabled',
          'data-installable': card.installable ? 'true' : 'false',
          onClick: () => { handlers.preview?.(card.id) },
        })
        grid.appendChild(marketViewMk(doc, 'div', { className: MARKET_VIEW_CLASS.card, 'data-id': card.id },
          marketViewMk(doc, 'strong', { className: MARKET_VIEW_CLASS.name, text: card.name }),
          marketViewMk(doc, 'span', { className: MARKET_VIEW_CLASS.meta, text: card.meta }),
          marketViewMk(doc, 'p', { className: MARKET_VIEW_CLASS.desc, text: card.desc }),
          badges,
          install))
      }
      return grid
    }

    /** 进度条 DOM：phase 落 data-phase，比例落宽度，失败时带重试按钮。 */
    function renderInstallProgress(doc, phase, handlers = {}) {
      const box = marketViewMk(doc, 'div', { className: MARKET_VIEW_CLASS.progress, 'data-phase': phase.phase })
      box.appendChild(marketViewMk(doc, 'div', { className: MARKET_VIEW_CLASS.bar, role: 'progressbar', 'aria-valuenow': String(Math.round(phase.ratio * 100)), 'aria-valuemin': '0', 'aria-valuemax': '100', style: `width:${Math.round(phase.ratio * 100)}%` }))
      box.appendChild(marketViewMk(doc, 'span', { className: MARKET_VIEW_CLASS.phase, text: phase.label }))
      if (phase.retryable) {
        box.appendChild(marketViewMk(doc, 'button', { className: 'dshh-btn', text: '重试', onClick: () => { handlers.retry?.() } }))
      }
      return box
    }

    // ===== src/client/market-cards.js =====
    /**
     * Card rendering for the harbor market (0.9.94 slice).
     *
     * Uses market-view.js models (gridModel/installPhase) and the existing
     * SKIN_MARKET class vocabulary. All top-level names live under the single
     * `marketCards` namespace so the classic-script inliner keeps its duplicate
     * identifier gate green alongside visual/skin-market.js.
     */

    const marketCards = (() => {
      function marketCardsAppend(parent, child) {
        if (typeof parent.append === 'function') parent.append(child);
        else parent.appendChild(child);
        return child;
      }

      function marketCardsEl(doc, tag, className, textValue) {
        const node = doc.createElement(tag);
        if (className) node.className = className;
        if (textValue !== undefined && textValue !== null) node.textContent = String(textValue);
        return node;
      }

      function marketCardsButton(doc, className, label, attrs, onClick) {
        const button = marketCardsEl(doc, 'button', className, label);
        button.setAttribute('type', 'button');
        for (const [key, value] of Object.entries(attrs ?? {})) {
          if (value !== undefined && value !== null) button.setAttribute(key, String(value));
        }
        button.addEventListener?.('click', () => onClick?.());
        return button;
      }

      function marketCardsProgress(handlers, id) {
        let phase = { phase: 'idle', ratio: 0, label: '', keepForm: false, retryable: false };
        if (typeof handlers?.jobFor === 'function') phase = installPhase(handlers.jobFor(id));
        let percent = 0;
        if (typeof handlers?.progressFor === 'function') percent = handlers.progressFor(id);
        else if (phase.phase !== 'idle' && phase.phase !== 'unknown') percent = phase.ratio * 100;
        return { percent: clampProgress(percent), phase: phase.phase };
      }

      /** `input` may be a gridModel result ({cards}) or a raw market state ({entries,...}). */
      function renderMarketCards(doc, input, handlers = {}) {
        let model = input;
        if (!model || !Array.isArray(model.cards)) {
          const state = input ?? {};
          const lang = handlers.lang ?? state.lang ?? 'zh';
          const entries = Array.isArray(state.entries)
            ? state.entries.map((entry) => pickLocalized(entry, lang))
            : [];
          model = gridModel({ ...state, entries });
        }
        const cards = Array.isArray(model.cards) ? model.cards : [];
        if (cards.length === 0) {
          return renderMarketState(doc, 'empty', {
            ...handlers,
            message: handlers.emptyMessage ?? model.emptyText ?? handlers.message,
          });
        }
        const grid = marketCardsEl(doc, 'div', SKIN_MARKET.grid);
        grid.setAttribute('data-kind', model.kind ?? 'ready');
        for (const card of cards) {
          const name = String(card.name ?? card.id ?? '');
          const letterText = letterOf({ displayName: name, name });
          const cardEl = marketCardsEl(doc, 'div', SKIN_MARKET.card);
          cardEl.setAttribute('data-id', String(card.id ?? ''));
          cardEl.setAttribute('data-letter', letterText);
          cardEl.setAttribute('data-installed', String(card.installed ?? 'no'));

          const letter = marketCardsEl(doc, 'span', SKIN_MARKET.letter, letterText);
          letter.setAttribute('aria-hidden', 'true');
          marketCardsAppend(cardEl, letter);
          marketCardsAppend(cardEl, marketCardsEl(doc, 'strong', SKIN_MARKET.name, name));
          marketCardsAppend(cardEl, marketCardsEl(doc, 'span', SKIN_MARKET.meta, card.meta ?? ''));

          const badges = marketCardsEl(doc, 'div', SKIN_MARKET.badges);
          for (const badge of Array.isArray(card.badges) ? card.badges : []) {
            const rawText = badge.text ?? '';
            const label = typeof handlers.badgeLabel === 'function' ? handlers.badgeLabel(rawText, badge) : rawText;
            const badgeEl = marketCardsEl(doc, 'span', 'dshh_v2_market_badge', label);
            badgeEl.setAttribute('data-tone', badge.tone ?? 'idle');
            marketCardsAppend(badges, badgeEl);
          }
          marketCardsAppend(cardEl, badges);
          const desc = card.desc || (card.pending === true ? (handlers.pendingDescription ?? '') : '');
          marketCardsAppend(cardEl, marketCardsEl(doc, 'p', SKIN_MARKET.desc, desc));

          const actions = marketCardsEl(doc, 'div', SKIN_MARKET.actions);
          marketCardsAppend(actions, marketCardsButton(doc, SKIN_MARKET.detail, handlers.detailLabel ?? '详情', {
            'data-action': 'market-card-detail', 'data-id': String(card.id ?? ''),
          }, () => { handlers.detail?.(card.id); }));
          const installable = card.installable === true;
          const preview = marketCardsButton(doc, SKIN_MARKET.install, handlers.previewLabel ?? '预览安装', {
            'data-action': 'market-card-preview', 'data-id': String(card.id ?? ''),
            'data-installable': installable ? 'true' : 'false',
          }, () => { if (installable && handlers.busy !== true) return handlers.preview?.(card.id); });
          if (!installable || handlers.busy === true) preview.setAttribute('disabled', 'disabled');
          if (!installable) preview.setAttribute('title', handlers.installedHint ?? '安装入口将在下个版本开放');
          marketCardsAppend(actions, preview);
          marketCardsAppend(cardEl, actions);

          const progress = marketCardsProgress(handlers, card.id);
          const progressEl = marketCardsEl(doc, 'div', SKIN_MARKET.progress);
          progressEl.setAttribute('role', 'progressbar');
          progressEl.setAttribute('aria-valuemin', '0');
          progressEl.setAttribute('aria-valuemax', '100');
          progressEl.setAttribute('aria-valuenow', String(progress.percent));
          progressEl.setAttribute('data-phase', progress.phase);
          const bar = marketCardsEl(doc, 'div', SKIN_MARKET.bar);
          bar.setAttribute('data-role', 'progress-bar');
          bar.style = bar.style ?? {};
          bar.style.width = `${progress.percent}%`;
          marketCardsAppend(progressEl, bar);
          marketCardsAppend(cardEl, progressEl);
          marketCardsAppend(grid, cardEl);
        }
        return grid;
      }

      /** loading = six same-height skeleton cards; error = retry; empty = refresh/add-source hints. */
      function renderMarketState(doc, kind, handlers = {}) {
        const stateName = kind === 'loading' || kind === 'error' || kind === 'empty' ? kind : 'empty';
        const root = marketCardsEl(doc, 'div', `${SKIN_MARKET.empty} ${SKIN_MARKET.state}`);
        root.setAttribute('data-state', stateName);
        if (stateName === 'loading') {
          const grid = marketCardsEl(doc, 'div', SKIN_MARKET.grid);
          for (let i = 0; i < 6; i += 1) {
            const skeleton = marketCardsEl(doc, 'div', `${SKIN_MARKET.card} ${SKIN_MARKET.skeleton}`);
            skeleton.setAttribute('data-skeleton', 'card');
            skeleton.setAttribute('aria-hidden', 'true');
            marketCardsAppend(grid, skeleton);
          }
          marketCardsAppend(root, grid);
          return root;
        }
        const message = stateName === 'error'
          ? (handlers.error ?? handlers.message ?? '加载失败')
          : (handlers.message ?? handlers.emptyMessage ?? '没有匹配的技能，刷新后重试或添加一个来源');
        marketCardsAppend(root, marketCardsEl(doc, 'p', SKIN_MARKET.stateText, message));
        const actions = marketCardsEl(doc, 'div', SKIN_MARKET.actions);
        if (stateName === 'error') {
          if (typeof handlers.onRetry === 'function') {
            marketCardsAppend(actions, marketCardsButton(doc, 'dshh-btn', handlers.retryLabel ?? '重试', { 'data-action': 'market-retry' }, handlers.onRetry));
          }
        } else {
          if (typeof handlers.onRefresh === 'function') {
            marketCardsAppend(actions, marketCardsButton(doc, SKIN_MARKET.detail, handlers.refreshLabel ?? '刷新', { 'data-action': 'market-empty-refresh' }, handlers.onRefresh));
          }
          if (typeof handlers.onAddSource === 'function') {
            marketCardsAppend(actions, marketCardsButton(doc, 'dshh-btn', handlers.addSourceLabel ?? '添加源', { 'data-action': 'market-empty-add-source' }, handlers.onAddSource));
          }
        }
        if (actions.children.length > 0) marketCardsAppend(root, actions);
        return root;
      }

      return { renderMarketCards, renderMarketState };
    })();


    // ===== src/client/market.js =====
    /**
     * 面板「市场」区（`0.9.0-rc.0` 只读浏览，`rc.1` 接安装，`rc.2` 接更新/卸载/长任务）。
     *
     * 与 dropzone 同属 panel 的子组件，规矩一样：
     * - **无顶层 import**（`scripts/build-client.mjs` 按拓扑内联进同一个 IIFE）；
     * - 顶层只导出 `createMarketSection`，其余标识符全部 `mkt` 前缀，避开重复标识符闸（0.7.0-rc.3 栽过一次：`el`/`esc` 与 panel 撞名）；
     * - 原生 DOM + `--dsw-alias-*` 令牌（硬编码色值在深色/半透明皮肤下必花）。
     *
     * 安装走两段式（与后端一致）：先 `/market/install-preview` 拿零写盘的判定 + token，
     * 卡片上把「写哪些文件 / 落到哪个根 / 审计结论 / 警告」给用户看清，再 `/market/install-apply`。
     * warn 档需二次确认：**自绘两步按钮**（第一次点击只上膛），不用 `window.confirm`——宿主 webview 里
     * 原生弹窗要么被屏蔽要么阻塞整个 UI，且拿不到多语文案。
     */

    function createMarketSection(options = {}) {
      const api = options.api
      const t = options.t || {}
      const lang = options.lang || 'zh'
      const doc = options.document ?? (typeof document !== 'undefined' ? document : null)
      injectSkinMarketStyles(doc)
      /** 进度的轮询间隔：真实环境 400ms 够跟手；单测传 0 免等。 */
      const pollMs = Number.isFinite(options.pollMs) ? options.pollMs : 400
      /** 冷源仍在后台扫描时，下一趟自动续等的间隔。 */
      const warmPollMs = Number.isFinite(options.warmPollMs) ? options.warmPollMs : 1200
      let warmTimer = null

      const state = {
        loading: false,
        query: '',
        source: '',
        entries: [],
        sources: [],
        // 源台账（/market/sources，零网络）：目录请求还在路上时先把下拉框填上
        sourceList: [],
        deferred: [],
        rejected: [],
        error: null,
        warming: false,
        takenAt: 0,
        detail: null,
        detailLoading: false,
        // 安装预览（rc.1）：同一时刻只挂一张卡，避免 token 与条目错位
        preview: null,
        previewLoading: false,
        armed: false,
        applying: false,
        message: null,
        // 台账 / 更新 / 长任务（rc.2）
        installs: [],
        installsLoading: false,
        installsError: null,
        updates: {},
        updating: false,
        armedUninstall: null,
        job: null,
        sortKey: '',
        direction: 'asc',
      }

      const node = mk('div', { className: 'dshh-market ' + SKIN_MARKET.root })
      const toolbar = mk('div', { className: 'dshh-toolbar' })
      const header = renderMarketHeader(doc, {
        count: 0,
        sortKey: 'name',
        direction: 'asc',
        sortLabels: {
          name: t.marketSortName || 'name',
          source: t.marketSortSource || 'source',
          audit: t.marketSortAudit || 'audit',
        },
        onSort: (key, direction) => { state.sortKey = key; state.direction = direction; renderList() },
      })
      const chipBox = mk('div', { className: 'dshh_v2_market_chip_box' })
      const previewBox = mk('div', { className: 'dshh-mkt-preview-wrap' })
      const listBox = mk('div', { className: 'dshh-market-list' })
      const installsBox = mk('div', { className: 'dshh-market-installs ' + SKIN_MARKET.grid })
      const detailBox = mk('div', { className: 'dshh-market-detail' })

      const search = mk('input', {
        type: 'search',
        className: 'dshh-input',
        placeholder: t.marketSearch || 'search',
        value: state.query,
      })
      search.addEventListener('keydown', event => {
        if (event.key === 'Enter') void load()
      })

      const sourceSel = mk('select', { className: 'dshh-select' })
      // 选源即重拉：服务端对「选定单源」不受首屏预算限制，这一枪才会去扫那个源
      sourceSel.addEventListener('change', () => load())
      const refreshBtn = mk('button', { className: 'dshh-btn', text: t.marketRefresh || 'refresh' })
      refreshBtn.addEventListener('click', () => load({ refresh: true }))

      const updateBtn = mk('button', { className: 'dshh-btn', text: t.marketCheckUpdates || 'updates' })
      updateBtn.addEventListener('click', () => checkUpdates())

      const statusLine = mk('div', { className: 'dshh-market-status' })

      toolbar.append(search, sourceSel, refreshBtn, updateBtn)
      node.append(toolbar, header, chipBox, statusLine, previewBox, listBox, installsBox, detailBox)

      function mk(tag, props = {}, children = []) {
        const elx = doc.createElement(tag)
        for (const [key, value] of Object.entries(props)) {
          // `false` 也得跳：`disabled="false"` 在 HTML 里依然是禁用态
          if (value === undefined || value === null || value === false) continue
          if (key === 'text') elx.textContent = String(value)
          else if (key === 'className') elx.className = value
          else if (key === 'onClick') elx.addEventListener('click', value)
          else elx.setAttribute(key, value)
        }
        for (const kid of children) {
          if (kid === null || kid === undefined) continue
          elx.append(kid)
        }
        return elx
      }

      /** 缓存年龄 → 人类可读（分钟/小时/天，不追求精确）。 */
      function ageLabel(ms) {
        if (!Number.isFinite(ms) || ms <= 0) return '0'
        const mins = Math.floor(ms / 60000)
        if (mins < 60) return `${mins}m`
        const hours = Math.floor(mins / 60)
        if (hours < 48) return `${hours}h`
        return `${Math.floor(hours / 24)}d`
      }

      function verdictClass(verdict) {
        return verdict === 'fail' ? 'fail' : verdict === 'warn' ? 'warn' : verdict === 'unknown' ? 'unknown' : 'ok'
      }

      /** 审计档位（ok/warn/fail/unknown）也走字典，不在中文界面裸露英文。 */
      function verdictLabel(raw) {
        const word = String(raw ?? '').trim().toLowerCase()
        if (word === 'ok' || word === 'allow' || word === 'pass') return t.marketVerdictOk || 'ok'
        if (word === 'warn' || word === 'review') return t.marketVerdictWarn || 'warn'
        if (word === 'fail' || word === 'block' || word === 'deny' || word === 'reject') return t.marketVerdictFail || 'fail'
        if (word === 'unknown') return t.marketVerdictUnknown || 'unknown'
        return raw === undefined || raw === null || raw === '' ? (t.marketVerdictUnknown || 'unknown') : String(raw)
      }

      /** 下拉选项的可见文本：标签 + 内置标记 + 失败/待扫后缀。 */
      function optionLabel(item) {
        const label = item.label ?? `${item.owner ?? ''}/${item.repo ?? ''}`
        const marks = []
        if (item.builtin === true) marks.push(t.marketBuiltin || 'builtin')
        if (item.deferred === true) marks.push(t.marketDeferred || 'queued')
        if (item.hit === false && item.error) marks.push(item.error)
        return marks.length > 0 ? `${label} (${marks.join(' · ')})` : label
      }

      function renderToolbar() {
        // 目录结果优先（它带 hit/error 状态）；没回来时退到源台账 —— 空下拉在真机上被读成「没有源」
        const items = state.sources.length > 0 ? state.sources : state.sourceList
        sourceSel.replaceChildren(
          mk('option', { value: '', text: t.marketSourceAll || '*' }),
          ...items.map(item => mk('option', { value: item.id, text: optionLabel(item) })),
        )
        sourceSel.value = state.source
      }

      function renderStatus() {
        const countNode = header.children?.[0]
        if (countNode) countNode.textContent = String(state.entries.length)
        if (chipBox && typeof chipBox.replaceChildren === 'function') {
          chipBox.replaceChildren(renderCategoryRow(doc, {
            chips: categoryChips(state.entries),
            total: state.entries.length,
            allLabel: t.marketAll || 'all',
            active: state.source === '' ? 'all' : state.source,
            onPick: (key) => { sourceSel.value = key === 'all' ? '' : key; void load() },
          }))
        }
        const hits = state.sources.filter(x => x.hit)
        const oldest = hits.length > 0 ? Math.max(...hits.map(x => x.cacheAgeMs || 0)) : 0
        const parts = [`${t.marketEntries || 'entries'}: ${state.entries.length}`]
        if (state.sources.length > 0) parts.push(`${t.marketSource || 'source'}: ${state.sources.length}`)
        if (hits.length > 0) parts.push(`${t.marketCacheAge || 'cache'}: ${ageLabel(oldest)}`)
        // 首屏只扫了前几个源：不说这一句，余下的源在界面上就是「凭空缺席」
        if (state.deferred.length > 0) parts.push(`${t.marketDeferred || 'queued'}: ${state.deferred.length}`)
        if (state.rejected.length > 0) parts.push(`${t.marketRejected || 'rejected'}: ${state.rejected.length}`)
        statusLine.textContent = parts.join(' · ')
      }

      function renderList() {
        const entryFor = (id) => state.entries.find((entry) => String(entry.id ?? entry.name) === String(id))
        const handlers = {
          lang,
          previewLabel: t.marketPreviewInstall || t.marketPreview || 'preview',
          detailLabel: t.marketDetails || 'details',
          retryLabel: t.marketRetry || 'retry',
          refreshLabel: t.marketRefresh || 'refresh',
          addSourceLabel: t.marketAddSource || 'add source',
          installedHint: t.marketInstallSoon || '',
          pendingDescription: t.marketPendingDescription || '',
          badgeLabel: (text) => {
            if (text === 'name!') return t.marketNameInvalid || text
            if (text === 'installed') return t.marketInstalled || text
            if (text === 'update') return t.marketStale || text
            const word = String(text ?? '').toLowerCase()
            if (['ok', 'allow', 'pass', 'warn', 'review', 'fail', 'block', 'deny', 'reject', 'unknown'].includes(word)) return verdictLabel(text)
            return text
          },
          busy: state.previewLoading === true || state.applying === true,
          jobFor: (id) => {
            const previewEntry = state.preview?.entry
            const previewId = previewEntry === undefined ? '' : String(previewEntry.id ?? previewEntry.name)
            if (String(id) !== previewId) return null
            if (state.job !== null) {
              const done = Number(state.job?.progress?.done ?? 0)
              const total = Number(state.job?.progress?.total ?? 0)
              return { state: state.job.state, progress: total > 0 ? done / total : 0 }
            }
            if (state.previewLoading === true) return { state: 'running', progress: 0 }
            return null
          },
          detail: (id) => { const entry = entryFor(id); if (entry !== undefined) return openDetail(entry) },
          preview: (id) => { const entry = entryFor(id); if (entry !== undefined) return openPreview(entry) },
          onRetry: () => { void load() },
          onRefresh: () => { void load({ refresh: true }) },
          onAddSource: typeof options.onAddSource === 'function' ? options.onAddSource : undefined,
        }
        // warming 时请求虽然回来了，目录仍在后台扫：继续显示加载态（已有部分条目则照常显示）。
        const kind = marketViewState({ entries: state.entries, loading: state.loading || state.warming, error: state.error })
        if (kind !== 'ready') {
          const emptyMessage = kind === 'empty' ? `${t.marketEmpty || '—'} ${t.marketEmptyHint || ''}`.trim() : undefined
          listBox.replaceChildren(marketCards.renderMarketState(doc, kind, { ...handlers, error: state.error ?? undefined, message: emptyMessage }))
          return
        }
        // Raw state (not a prebuilt model): market-cards localizes each entry for
        // `lang` before filtering, so search also matches the translated copy.
        listBox.replaceChildren(marketCards.renderMarketCards(doc, {
          entries: state.entries, query: state.query, source: state.source,
        }, handlers))
      }

      /** 拉预览（不写盘）。失败也卡片化展示，拦掉不说清是假闸。 */
      async function openPreview(entry) {
        state.previewLoading = true
        state.armed = false
        state.message = null
        state.preview = { entry }
        renderPreview()
        try {
          const got = await api.marketInstallPreview({
            sourceId: entry.sourceId,
            name: entry.name,
            targetSource: 'user-dsh',
          })
          state.preview = got
        } catch (error) {
          state.preview = { error: error?.message ?? String(error), entry }
        }
        state.previewLoading = false
        renderPreview()
      }

      function renderPreview() {
        if (state.previewLoading) {
          previewBox.replaceChildren(mk('div', { className: 'dshh-empty', text: t.loading || '…' }))
          return
        }
        const pv = state.preview
        if (pv === null) {
          // 安装完成后的回执行（卡片已收，但不代表刚才那一发没有结果）
          previewBox.replaceChildren(...(state.message === null ? [] : [mk('div', { className: 'dshh-mkt-preview' }, [
            mk('div', { className: 'dshh-drop-msg', text: state.message }),
          ])]))
          return
        }
        if (pv.previewToken === undefined) {
          previewBox.replaceChildren(
            mk('div', { className: 'dshh-mkt-preview' }, [
              mk('div', { className: 'dshh-mkt-preview-head' }, [
                mk('strong', { text: t.marketInstallFail || 'blocked' }),
                mk('span', { className: 'dshh-state dshh-state-fail', text: pv.error || 'unknown' }),
              ]),
              mk('div', { className: 'dshh-market-desc', text: pv.message || '' }),
              mk('div', { className: 'dshh-mkt-actions' }, [
                mk('button', { className: 'dshh-btn', text: t.marketConfirmNo || 'close', onClick: () => closePreview() }),
              ]),
            ]),
          )
          return
        }

        const needsConfirm = pv.needsConfirm === true
        const head = mk('div', { className: 'dshh-mkt-preview-head' }, [
          mk('strong', { text: t.marketPreview || 'preview' }),
          mk('span', { text: pv.entry?.name ?? '' }),
          mk('span', { className: 'dshh-state dshh-state-unknown', text: `${t.marketTargetRoot || 'root'}: ${pv.targetRoot?.source ?? '?'}` }),
          mk('span', { className: `dshh-state dshh-state-${verdictClass(pv.entry?.audit?.verdict)}`, text: verdictLabel(pv.entry?.audit?.verdict) }),
        ])
        const files = mk('ul', { className: 'dshh-mkt-preview-list' },
          (pv.willWrite ?? []).map(path => mk('li', { text: path })))
        const warns = (pv.warnings ?? []).length > 0
          ? mk('ul', { className: 'dshh-mkt-warns' }, (pv.warnings ?? []).map(w => mk('li', { text: w })))
          : mk('span', {})
        const renamed = pv.entry?.renamed === true
          ? mk('div', { className: 'dshh-market-desc', text: `${pv.entry.name} → ${pv.entry.finalName}` })
          : mk('span', {})

        const confirmBtn = mk('button', {
          className: `dshh-btn ${needsConfirm && !state.armed ? '' : 'dshh-btn-primary'}`.trim(),
          text: state.applying
            ? (t.marketApplying || '…')
            : (needsConfirm && !state.armed ? (t.marketConfirmArm || 'confirm?') : (t.marketConfirmYes || 'install')),
          disabled: state.applying,
          onClick: () => applyInstall(),
        })
        // 进度的真相只有 job 表知道：把 stage 与 done/total 原样上桌，不编百分比
        const prog = state.job?.progress ?? {}
        const jobLine = state.job !== null
          ? mk('div', { className: 'dshh-market-desc', text: `${t.marketJobRunning || 'running'} · ${state.job.stage ?? ''} ${prog.done ?? 0}/${prog.total ?? 0}` })
          : mk('span', {})
        const cancelBtn = state.applying === true && state.job !== null
          ? mk('button', { className: 'dshh-btn', text: t.marketJobCancel || 'cancel job', onClick: () => cancelJob() })
          : null
        const actions = mk('div', { className: 'dshh-mkt-actions' }, [
          confirmBtn,
          cancelBtn,
          mk('button', { className: 'dshh-btn', text: t.marketConfirmNo || 'cancel', onClick: () => closePreview(), disabled: state.applying ? 'disabled' : undefined }),
          state.message !== null ? mk('span', { className: 'dshh-drop-msg', text: state.message }) : mk('span', {}),
        ])

        previewBox.replaceChildren(mk('div', { className: 'dshh-mkt-preview' }, [head, renamed, files, warns, jobLine, actions]))
      }

      function closePreview() {
        state.preview = null
        state.armed = false
        renderPreview()
      }

      /**
       * 落盘。warn 档未上膛时第一次点击只置 `armed`（自绘二次确认），不发请求。
       * rc.2 起走异步：拿 `jobId` 后轮询进度，卡片挂在上面直到任务收尾（期间可取消）。
       */
      async function applyInstall() {
        const pv = state.preview
        if (pv === null || pv.previewToken === undefined) return
        if (pv.needsConfirm === true && state.armed !== true) {
          state.armed = true
          renderPreview()
          return
        }
        state.applying = true
        state.message = null
        renderPreview()
        let done = false
        try {
          const out = await api.marketInstallApply({ previewToken: pv.previewToken, confirm: pv.needsConfirm === true, async: true })
          if (out?.jobId === undefined) throw new Error(out?.error ?? 'apply-failed')
          const job = await pollJob(out.jobId)
          if (job.state === 'done') {
            done = true
            state.message = t.marketInstallDone || 'done'
          } else if (job.state === 'canceled') {
            state.message = t.marketJobCanceled || 'canceled'
          } else {
            state.message = job.reason ?? job.message ?? 'failed'
          }
        } catch (error) {
          // 409 preview-stale 等：保留卡片让用户看见被拒原因，只重置上膛
          state.message = error?.message ?? String(error)
          state.armed = false
        }
        state.applying = false
        state.job = null
        if (done) {
          state.preview = null
          state.armed = false
          renderPreview()
          // 装完重拉目录：台账合并出的 `installed` 彽章靠这一次刷新体现
          await load()
        } else {
          renderPreview()
          renderList()
          await loadInstalls()
        }
      }
      
      /** 轮询长任务进度；终态前每 `pollMs`（默认 400ms）重画一次进度行（不起常驻定时器，跟着这次安装走）。 */
      async function pollJob(id, limit = 300) {
        for (let i = 0; i < limit; i += 1) {
          const got = await api.marketJob(id)
          const job = got?.job ?? null
          state.job = job
          renderPreview()
          if (job === null) throw new Error('job-not-found')
          if (job.state !== 'running') return job
          await new Promise(resolve => setTimeout(resolve, pollMs))
        }
        return state.job ?? { state: 'running' }
      }
      
      async function cancelJob() {
        const job = state.job
        if (job === null || job.id === undefined) return
        try {
          await api.marketJobCancel(job.id)
          state.message = t.marketJobCanceled || 'canceled'
        } catch (error) {
          state.message = error?.message ?? String(error)
        }
        renderPreview()
      }
      
      // ---------------------------------------------------------------- 台账区（rc.2）
      async function loadInstalls() {
        state.installsLoading = true
        state.installsError = null
        renderInstalls()
        try {
          const got = await api.marketInstalls()
          state.installs = got?.installs ?? []
        } catch (error) {
          state.installs = []
          state.installsError = error?.message ?? String(error)
        }
        state.installsLoading = false
        renderInstalls()
      }
      
      async function checkUpdates() {
        state.updating = true
        updateBtn.textContent = t.marketUpdating || 'checking…'
        updateBtn.setAttribute('disabled', 'true')
        renderInstalls()
        try {
          const got = await api.marketUpdateCheck({})
          const map = {}
          for (const item of got?.items ?? []) map[String(item.name).toLowerCase()] = item
          state.updates = map
          state.message = null
        } catch (error) {
          state.message = error?.message ?? String(error)
        }
        state.updating = false
        updateBtn.textContent = t.marketCheckUpdates || 'updates'
        updateBtn.removeAttribute('disabled')
        renderInstalls()
      }
      
      function renderInstalls() {
        const head = mk('div', { className: 'dshh-dup-heading', text: t.marketInstalledTitle || 'installed' })
        const stateClass = `${SKIN_MARKET.empty} ${SKIN_MARKET.state}`
        if (state.installsLoading) {
          installsBox.replaceChildren(head, mk('div', { className: stateClass, text: t.loading || '…' }))
          return
        }
        if (state.installsError !== null) {
          installsBox.replaceChildren(head, mk('div', { className: stateClass, text: state.installsError }))
          return
        }
        if (state.installs.length === 0) {
          installsBox.replaceChildren(head, mk('div', { className: stateClass, text: t.marketNoInstalls || '—' }))
          return
        }

        const cards = state.installs.map(record => {
          const name = String(record.name ?? '')
          const shown = record.displayName || name
          const upd = state.updates[name.toLowerCase()]
          const badges = [mk('span', { className: 'dshh-state', text: record.mode ?? 'copy' })]
          if (record.orphan === true) badges.push(mk('span', { className: 'dshh-state dshh-state-fail', text: 'orphan' }))
          if ((record.modifiedCount ?? 0) > 0) badges.push(mk('span', { className: 'dshh-state dshh-state-warn', text: `edited:${record.modifiedCount}` }))
          if (upd?.stale === true) badges.push(mk('span', { className: 'dshh-state dshh-state-warn', text: `${t.marketStaleTo || 'update'} → ${String(upd.latestSha ?? '').slice(0, 8)}` }))
          else if (upd !== undefined && upd.stale === false) badges.push(mk('span', { className: 'dshh-state dshh-state-ok', text: 'latest' }))
          else if (upd?.error !== undefined) badges.push(mk('span', { className: 'dshh-state dshh-state-unknown', text: upd.error }))

          const armed = state.armedUninstall === name
          const actions = mk('div', { className: `${SKIN_MARKET.actions} dshh-mkt-actions` }, [
            mk('button', {
              className: `dshh-btn ${armed ? 'dshh-btn-primary' : ''}`.trim(),
              text: armed ? (t.marketUninstallYes || 'confirm removal') : (t.marketUninstall || 'uninstall'),
              title: armed ? (t.marketUninstallArm || '') : '',
              onClick: () => uninstallOne(record),
            }),
            state.message !== null && armed === false ? mk('span', { className: 'dshh-drop-msg', text: state.message }) : mk('span', {}),
          ])
          const letterText = letterOf({ displayName: shown, name })
          const meta = ' ' + [shown === name ? null : name, `@ ${record.sourceLabel || record.sourceId || ''}`, `· ${record.targetRoot ?? ''}`].filter(x => x !== null).join(' ')
          return mk('div', { className: `${SKIN_MARKET.card} dshh-market-installed-card`, 'data-id': name, 'data-letter': letterText }, [
            mk('span', { className: SKIN_MARKET.letter, 'aria-hidden': 'true', text: letterText }),
            mk('div', { className: 'dshh-market-name' }, [
              mk('strong', { text: shown }),
              mk('span', { className: 'dshh-dup-meta', text: meta }),
            ]),
            mk('div', { className: `${SKIN_MARKET.badges} dshh-market-badges` }, badges),
            actions,
          ])
        })
        installsBox.replaceChildren(head, ...cards)
      }

      /** 卸载同样两步（默认不 force：被改过的文件后端会自己留着）。 */
      async function uninstallOne(record) {
        const name = String(record.name ?? '')
        if (state.armedUninstall !== name) {
          state.armedUninstall = name
          renderInstalls()
          return
        }
        state.armedUninstall = null
        try {
          const out = await api.marketUninstall({ name, sourceId: record.sourceId })
          state.message = out?.kept?.length > 0
            ? `${t.marketUninstallKept || 'kept'}: ${out.kept.join(', ')}`
            : (t.marketUninstallDone || 'removed')
          if (out?.ledgerRemoved !== true && out?.kept?.length > 0) state.armedUninstall = null
        } catch (error) {
          state.message = error?.message ?? String(error)
        }
        await loadInstalls()
        await load()
      }

      async function openDetail(entry) {
        state.detailLoading = true
        renderDetail()
        try {
          const got = await api.marketItem(entry.sourceId, entry.name)
          state.detail = got
          state.error = null
        } catch (error) {
          state.detail = null
          state.error = error.message
        }
        state.detailLoading = false
        renderDetail()
      }

      function renderDetail() {
        if (state.detailLoading) {
          detailBox.replaceChildren(mk('div', { className: 'dshh-empty', text: t.loading || '…' }))
          return
        }
        const detail = state.detail
        if (detail === null || detail.entry === undefined) {
          detailBox.replaceChildren()
          return
        }
        const findings = (detail.audit?.findings ?? []).map(hit =>
          mk('li', { text: `${hit.rule} ${hit.message}` }),
        )
        detailBox.replaceChildren(
          mk('div', { className: 'dshh-dup-heading', text: `${detail.entry.name} · ${detail.entry.sourceLabel}` }),
          mk('pre', { className: 'dshh-market-body', text: detail.content ?? '' }),
          findings.length > 0 ? mk('ul', {}, findings) : mk('span', {}),
        )
      }

      /**
       * 源台账（本地读盘）。失败不报错：目录回来后会覆盖下拉内容，这一枪只是让界面别空着。
       */
      async function loadSources() {
        try {
          const got = await api.marketSources()
          state.sourceList = got?.sources ?? []
          if (state.sources.length === 0) renderToolbar()
        } catch {
          /* ignore */
        }
      }

      /**
       * 拉一次目录。**必须回布尔**：调用方（panel）靠它决定「首次进入才拉」这道闸门
       * 能不能关——本函数自己吞异常从不抛，若只回 undefined 就等于永远算成功。
       */
      async function load(opts = {}) {
        if (warmTimer !== null) { clearTimeout(warmTimer); warmTimer = null }
        state.loading = true
        state.warming = false
        state.error = null
        state.query = search.value || ''
        state.source = sourceSel.value || ''
        renderList()
        void loadSources()
        try {
          const got = await api.marketCatalog({ q: state.query, source: state.source, refresh: opts.refresh === true })
          state.entries = got.entries ?? []
          state.sources = got.sources ?? []
          state.deferred = got.deferred ?? []
          state.rejected = got.rejected ?? []
          state.takenAt = got.takenAt ?? 0
          state.warming = got.warming === true
          state.loading = false
          renderToolbar()
          renderStatus()
          renderList()
          renderDetail()
          // 台账区跟着目录走（卸载后两边必须一致，不单独加刷新钮）
          await loadInstalls()
          if (state.warming) scheduleWarmPoll()
          return true
        } catch (error) {
          state.loading = false
          state.warming = false
          state.error = error.message
          renderList()
          return false
        }
      }

      /** 服务端冷源扫描尚未收齐：过一会儿再拉一次，直到 warming 消失。 */
      function scheduleWarmPoll() {
        if (warmTimer !== null) return
        warmTimer = setTimeout(() => {
          warmTimer = null
          if (doc && node.isConnected === false) return
          void load()
        }, warmPollMs)
      }

      return { node, load, state, loadInstalls, checkUpdates }
    }


    // ===== src/client/vault.js =====
    /**
     * 面板「统筹」区（`0.9.0-rc.7`：只读矩阵 + 收编向导）。
     *
     * 补的是 vault-unified 计划里 task_25/26 那块空白——后端 0.8.0-rc.0/rc.1 就有
     * `/vault/matrix` 与 `/vault/adopt/preview|apply|rollback`，但 `src/client` 里
     * 一个调用点都没有，真人只能用 token 打 HTTP。
     *
     * 规矩与 market.js 一致：
     * - **无顶层 import**（`scripts/build-client.mjs` 按拓扑内联进同一个 IIFE）；
     * - 顶层只导出 `createVaultSection`，其余标识符全部 `vlt` 前缀，避开重复标识符闸；
     * - 原生 DOM + `--dsw-alias-*` 令牌（硬编码色值在深色/半透明皮肤下必花）。
     *
     * 未做的部分（如实反映在界面上，不假装能点）：影子开关 `/vault/shadow`、
     * copy 漂移 `drift.js`、影响对照 `/vault/impact`、备份导出（计划 Phase 3–4）
     * —— 矩阵里这几列只能看，按钮一律不给。
     */
    function createVaultSection(options = {}) {
      const api = options.api
      const t = options.t || {}
      const doc = options.document ?? (typeof document !== 'undefined' ? document : null)

      const state = {
        loading: false,
        error: null,
        takenAt: 0,
        ssotPath: '',
        columns: [],
        rows: [],
        summary: null,
        // 勾选的待收编名（null = 全量交给服务端判定）
        only: [],
        policy: 'rank',
        plan: null,
        planLoading: false,
        armed: false,
        applying: false,
        lastRunId: null,
        message: null,
      }

      const node = vltMk('div', { className: 'dshh-vault' }, doc)
      const toolbar = vltMk('div', { className: 'dshh-toolbar' }, doc)
      const statusLine = vltMk('div', { className: 'dshh-market-status' }, doc)
      const tableBox = vltMk('div', { className: 'dshh-vault-matrix' }, doc)
      const planBox = vltMk('div', { className: 'dshh-vault-plan' }, doc)
      const msgLine = vltMk('div', { className: 'dshh-drop-msg' }, doc)

      const policySel = vltMk('select', { className: 'dshh-select' }, doc)
      policySel.append(
        vltMk('option', { value: 'rank', text: t.vaultPolicyRank || 'rank' }, doc),
        vltMk('option', { value: 'rename', text: t.vaultPolicyRename || 'rename' }, doc),
        vltMk('option', { value: 'skip', text: t.vaultPolicySkip || 'skip' }, doc),
      )
      policySel.addEventListener('change', () => {
        state.policy = policySel.value
        // 策略变了旧计划就作废：apply 侧会按 policy 重算，留着卡片只会让人误按
        state.plan = null
        state.armed = false
        renderPlan()
      })

      const refreshBtn = vltMk('button', { className: 'dshh-btn', text: t.vaultRefresh || 'refresh' }, doc)
      refreshBtn.addEventListener('click', () => load())

      const selectAllBtn = vltMk('button', { className: 'dshh-btn', text: t.vaultSelectAll || 'select all' }, doc)
      selectAllBtn.addEventListener('click', () => {
        const names = adoptableNames()
        state.only = state.only.length === names.length ? [] : names.slice()
        // 重画表格即重画勾选态（不去 querySelector 反查：DOM 替身不必支持选择器）
        renderTable()
        state.plan = null
        state.armed = false
        renderPlan()
      })

      const previewBtn = vltMk('button', { className: 'dshh-btn', text: t.vaultPreview || 'preview' }, doc)
      previewBtn.addEventListener('click', () => loadPlan())

      const applyBtn = vltMk('button', { className: 'dshh-btn dshh-btn-primary', text: t.vaultApply || 'apply' }, doc)
      applyBtn.addEventListener('click', () => doApply())

      const rollbackBtn = vltMk('button', { className: 'dshh-btn', text: t.vaultRollback || 'rollback' }, doc)
      rollbackBtn.addEventListener('click', () => doRollback())

      toolbar.append(policySel, refreshBtn, selectAllBtn, vltMk('span', { className: 'dshh-spacer' }, doc), previewBtn, applyBtn, rollbackBtn)
      node.append(toolbar, statusLine, tableBox, planBox, msgLine)

      // 初始态：没有计划就没有可执行动作，两个钮都得锁着（同 rc.6 拖入区的教训——
      // 只在 handler 里静默 return 的钮看上去可点，真机上被读成「功能坏了」）
      applyBtn.disabled = true
      rollbackBtn.disabled = true
      // 计划卡得在构造期就隐掉：renderPlan 只在数据变化时跑，不补这一句则
      // 首次拉到数据前空卡框摆在桌上（hidden 仍为默认 false）
      renderPlan()

      /** 有可收编格的行名（occupied + adoptable 的格）；其余行不给复选框。 */
      function adoptableNames() {
        const out = []
        for (const row of state.rows) {
          if ((row.cells ?? []).some(cell => cell.adoptable === true)) out.push(row.name)
        }
        return out
      }

      function isChecked(name) {
        return state.only.some(n => String(n).toLowerCase() === String(name).toLowerCase())
      }

      /** 拉矩阵。**成功且拿到回包才返 true**（供面板首屏重试判定；同 market.load 口径）。 */
      function load() {
        if (state.loading) return Promise.resolve(false)
        state.loading = true
        state.error = null
        renderStatus()
        renderTable()
        return api.vaultMatrix()
          .then(payload => {
            state.loading = false
            state.takenAt = payload?.takenAt ?? 0
            state.ssotPath = payload?.ssotPath ?? ''
            state.columns = payload?.columns ?? []
            state.rows = payload?.rows ?? []
            state.summary = payload?.summary ?? null
            // 行集变了，勾选里已经不存在的名字要摘掉（收编成功后重扫即自然收敛）
            const alive = new Set(state.rows.map(r => String(r.name).toLowerCase()))
            state.only = state.only.filter(n => alive.has(String(n).toLowerCase()))
            renderStatus()
            renderTable()
            renderPlan()
            return true
          })
          .catch(error => {
            state.loading = false
            state.error = error?.message ?? String(error)
            renderTable()
            return false
          })
      }

      function loadPlan() {
        if (state.planLoading) return Promise.resolve(false)
        state.planLoading = true
        state.armed = false
        renderPlan()
        return api.vaultAdoptPreview({ policy: state.policy, only: state.only.length > 0 ? state.only : [] })
          .then(payload => {
            state.planLoading = false
            state.plan = payload?.plan ?? null
            state.message = null
            renderPlan()
            return true
          })
          .catch(error => {
            state.planLoading = false
            state.message = error?.message ?? String(error)
            renderPlan()
            return false
          })
      }

      /** 自绘两步确认（宿主 webview 里原生 confirm 会被屏蔽或阻塞整棵 UI）。 */
      function doApply() {
        if (state.applying) return Promise.resolve(false)
        if (state.plan?.ok !== true || (state.plan.moves ?? []).length === 0) return Promise.resolve(false)
        if (state.armed !== true) {
          state.armed = true
          renderPlan()
          return Promise.resolve(false)
        }
        state.applying = true
        renderPlan()
        return api.vaultAdoptApply({ policy: state.policy, only: state.only.length > 0 ? state.only : [], confirm: true })
          .then(payload => {
            state.applying = false
            state.armed = false
            const result = payload?.result ?? {}
            state.lastRunId = result.runId ?? null
            const failed = (result.items ?? []).filter(i => i.status !== 'moved' && i.status !== 'ok')
            state.message = result.ok === true
              ? `${t.vaultApplied || 'applied'}：${(result.items ?? []).length} 项`
              : `${result.reason ?? 'item-failed'}（失败 ${failed.length} 项）`
            // 写盘后旧计划就是陈账：留着卡片等于让人能再按一次同一批 moves
            state.plan = null
            // 写盘后矩阵必须重扫，否则界面还画着收编前的旧分布
            return load().then(() => {
              renderPlan()
              return true
            })
          })
          .catch(error => {
            state.applying = false
            state.armed = false
            state.message = error?.message ?? String(error)
            renderPlan()
            return false
          })
      }

      function doRollback() {
        if (state.applying || state.lastRunId === null) return Promise.resolve(false)
        state.applying = true
        renderPlan()
        return api.vaultAdoptRollback(state.lastRunId)
          .then(payload => {
            state.applying = false
            const result = payload?.result ?? {}
            state.message = `${t.vaultRolledBack || 'rolled back'}：${result.restored ?? 0} 项`
            if (result.ok === true) state.lastRunId = null
            return load().then(() => {
              renderPlan()
              return true
            })
          })
          .catch(error => {
            state.applying = false
            state.message = error?.message ?? String(error)
            renderPlan()
            return false
          })
      }

      function renderStatus() {
        const s = state.summary
        const parts = [`${t.vaultSsot || 'SSOT'}: ${state.ssotPath || '—'}`]
        if (s !== null) {
          parts.push(`${t.vaultStateDirect || 'direct'} ${s.direct}`)
          parts.push(`${t.vaultStateShadow || 'shadow'} ${s.linked}`)
          parts.push(`${t.vaultStateMissing || 'missing'} ${s.missing}`)
          parts.push(`${t.vaultStateDangling || 'dangling'} ${s.dangling}`)
          parts.push(`${t.vaultStateOccupied || 'occupied'} ${s.conflict}`)
        }
        parts.push(`${t.vaultAdoptable || 'adoptable'} ${adoptableNames().length}`)
        parts.push(`${t.vaultColumns || 'columns'} ${state.columns.length}`)
        statusLine.textContent = parts.join(' · ')
      }

      function columnLabel(col) {
        const scope = col.scope === 'project'
          ? ` · ${t.vaultScopeProject || 'project'}`
          : col.scope === 'user' ? ` · ${t.vaultScopeUser || 'user'}` : ''
        return `${col.label ?? col.agent}${scope}`
      }

      function stateText(cell) {
        const map = {
          direct: t.vaultStateDirect,
          shadow: t.vaultStateShadow,
          missing: t.vaultStateMissing,
          dangling: t.vaultStateDangling,
          occupied: t.vaultStateOccupied,
        }
        return map[cell] ?? cell
      }

      /**
       * 这一行的**来源**（实体文件在哪）。
       *
       * 不这么干真机上就读不懂：面板宽度和 10 列不成比例，后面的列被横向截掉，
       * 于是一条只存在于千问办公目录的技能看上去是「全列缺失却带个勾选框」，
       * 像坏了而不是「你还没扫到右边」。列在右侧也算不出来，就把答案直接标在行名旁。
       * @returns {Array<{label:string, path:string|null}>}
       */
      function sourceChips(row) {
        if (row.ssot === true) {
          return [{ label: t.vaultSsot || 'SSOT', path: row.ssotReal ?? null }]
        }
        const out = []
        for (const cell of row.cells ?? []) {
          // 只算私有格：共享格的 direct 是「原生读主库」这种读取方式，不是存放位置
          if (cell.kind !== 'private' || cell.state === 'missing') continue
          // 后缀只在分格家给：列头的口径就是 `splitCells ? scope : 'all'`，
          // 拿 cell.scope 本身判会给千问办公这种不分格的家挂上个多余的「用户级」
          const suffix = cell.splitCells !== true
            ? ''
            : cell.scope === 'project' ? ` · ${t.vaultScopeProject || 'project'}` : ` · ${t.vaultScopeUser || 'user'}`
          out.push({
            label: `${cell.label ?? cell.agent}${suffix} · ${stateText(cell.state)}`,
            path: cell.realpath ?? null,
          })
        }
        return out.length > 0 ? out : [{ label: '—', path: null }]
      }

      function renderTable() {
        if (state.loading && state.rows.length === 0) {
          tableBox.replaceChildren(vltMk('div', { className: 'dshh-empty', text: t.vaultLoading || 'loading…' }, doc))
          return
        }
        if (state.error !== null) {
          tableBox.replaceChildren(vltMk('div', { className: 'dshh-empty', text: state.error }, doc))
          return
        }
        if (state.rows.length === 0) {
          tableBox.replaceChildren(vltMk('div', { className: 'dshh-empty', text: t.vaultEmpty || 'no rows' }, doc))
          return
        }

        const head = vltMk('tr', {}, doc)
        head.append(vltMk('th', { text: '' }, doc))
        head.append(vltMk('th', { text: t.vaultColSkill || 'skill' }, doc))
        for (const col of state.columns) {
          head.append(vltMk('th', { className: 'dshh-vault-col', text: `${columnLabel(col)} ${col.tier ?? ''}`.trim() }, doc))
        }

        const adoptableSet = new Set(adoptableNames())
        const body = state.rows.map(row => {
          const tr = vltMk('tr', {}, doc)
          if (adoptableSet.has(row.name)) {
            const td = vltMk('td', {}, doc)
            const box = vltMk('input', { type: 'checkbox', className: 'dshh-vault-check' }, doc)
            box.checked = isChecked(row.name)
            box.addEventListener('change', () => {
              if (box.checked) {
                if (!isChecked(row.name)) state.only.push(row.name)
              } else {
                state.only = state.only.filter(n => String(n).toLowerCase() !== String(row.name).toLowerCase())
              }
              // 勾选变了，上一份计划就是旧的：撤掉并锁住应用钮
              state.plan = null
              state.armed = false
              renderPlan()
            })
            td.append(box)
            tr.append(td)
          } else {
            tr.append(vltMk('td', {}, doc))
          }

          const nameTd = vltMk('td', {}, doc)
          nameTd.append(vltMk('span', { className: 'dshh-vault-name', text: row.name }, doc))
          if (row.ssot !== true) {
            nameTd.append(vltMk('span', { className: 'dshh-vault-tag', text: t.vaultNotInSsot || 'not in SSOT' }, doc))
          }
          // 来源紧跟行名：列被横向截掉时这是唯一能看出「这条从哪来」的地方
          const chips = sourceChips(row)
          nameTd.append(vltMk('span', { className: 'dshh-vault-source-label', text: `${t.vaultSource || 'source'}:` }, doc))
          for (const chip of chips) {
            const tag = vltMk('span', { className: 'dshh-vault-source', text: chip.label }, doc)
            if (chip.path !== null) tag.setAttribute('title', chip.path)
            nameTd.append(tag)
          }
          if (row.dshShadow !== undefined) {
            nameTd.append(vltMk('span', { className: 'dshh-shadow-tag', text: `${t.vaultDshShadow || 'shadowed'}: ${row.dshShadow}` }, doc))
          }
          if ((row.conflicts ?? []).length > 0) {
            nameTd.append(vltMk('span', { className: 'dshh-vault-tag', text: `${t.vaultForeign || 'foreign'}: ${row.conflicts.join(', ')}` }, doc))
          }
          tr.append(nameTd)

          for (const col of state.columns) {
            const key = col.key
            const cellState = (row.columnStates ?? {})[key] ?? 'missing'
            const cell = (row.cells ?? []).find(c =>
              (c.splitCells === true ? `${c.agent}:${c.scope}` : c.agent) === key) ?? {}
            const td = vltMk('td', {}, doc)
            const badge = vltMk('span', { className: 'dshh-vault-cell', text: stateText(cellState) }, doc)
            badge.setAttribute('data-state', cellState)
            td.append(badge)
            if (cell.copyOnly === true) {
              td.append(vltMk('span', { className: 'dshh-vault-tag', text: t.vaultCopyOnly || 'copy-only' }, doc))
            }
            if (cell.form === 'link' && cellState === 'shadow') {
              td.append(vltMk('span', { className: 'dshh-vault-tag', text: t.vaultFormLink || 'link' }, doc))
            }
            if (cell.switchKey !== undefined) {
              // 开关键是列的属性（direct 也依赖它），不是状态衍生物：direct 不标就等于隐了真正需要盯的那一格
              td.append(vltMk('span', { className: 'dshh-vault-tag', text: `${t.vaultSwitch || 'switch'}: ${cell.switchKey}` }, doc))
            }
            tr.append(td)
          }
          return tr
        })

        const table = vltMk('table', { className: 'dshh-table dshh-vault-table' }, doc)
        const thead = vltMk('thead', {}, doc)
        thead.append(head)
        table.append(thead)
        const tbody = vltMk('tbody', {}, doc)
        tbody.append(...body)
        table.append(tbody)
        tableBox.replaceChildren(table)
      }

      function renderPlan() {
        const plan = state.plan
        applyBtn.disabled = !(plan?.ok === true && (plan.moves ?? []).length > 0 && !state.applying)
        rollbackBtn.disabled = state.lastRunId === null || state.applying
        applyBtn.textContent = state.armed === true
          ? (t.vaultArm || 'confirm apply')
          : (t.vaultApply || 'apply')
        if (state.applying) applyBtn.textContent = t.vaultApplying || 'applying…'
        msgLine.textContent = state.message ?? ''

        if (plan === null) {
          planBox.hidden = true
          planBox.replaceChildren()
          return
        }
        planBox.hidden = false
        const parts = [vltMk('div', { className: 'dshh-dup-heading', text: t.vaultPlanTitle || 'adopt plan' }, doc)]

        const totals = plan.totals ?? { moves: (plan.moves ?? []).length, conflicts: (plan.conflicts ?? []).length, skipped: (plan.skipped ?? []).length }
        parts.push(vltMk('div', { className: 'dshh-dup-meta', text: `${t.vaultMoves || 'moves'} ${totals.moves} · ${t.vaultConflicts || 'conflicts'} ${totals.conflicts} · ${t.vaultSkipped || 'skipped'} ${totals.skipped}` }, doc))

        for (const move of plan.moves ?? []) {
          const line = vltMk('div', { className: 'dshh-dup-row' }, doc)
          line.append(vltMk('span', { className: 'dshh-dup-winner', text: move.name }, doc))
          line.append(vltMk('span', { className: 'dshh-dup-meta', text: `${move.from ?? '—'} → ${move.target}` }, doc))
          const shadows = (move.shadows ?? [])
            .map(s => `${s.agent}:${s.action}`)
            .join(' ')
          if (shadows !== '') line.append(vltMk('span', { className: 'dshh-vault-tag', text: `${t.vaultShadows || 'shadows'} ${shadows}` }, doc))
          parts.push(line)
        }

        const conflicts = plan.conflicts ?? []
        if (conflicts.length > 0) {
          parts.push(vltMk('div', { className: 'dshh-dup-title', text: t.vaultConflicts || 'conflicts' }, doc))
          for (const c of conflicts) {
            const who = Array.isArray(c.agents) ? c.agents.join(', ') : `${c.winner ?? '?'} ≫ ${(c.losers ?? []).join(', ')}`
            const line = vltMk('div', { className: 'dshh-dup-row' }, doc)
            line.append(vltMk('span', { text: `${c.name} · ${c.reason} · ${who}` }, doc))
            parts.push(line)
          }
        }

        const checks = (plan.checks ?? []).filter(c => c.state !== 'ok')
        if (checks.length > 0) {
          const ul = vltMk('ul', { className: 'dshh-mkt-warns' }, doc)
          for (const c of checks) ul.append(vltMk('li', { text: `${c.agent} · ${c.message}` }, doc))
          parts.push(ul)
        }

        planBox.replaceChildren(...parts)
      }

      return { node, load, state, loadPlan }
    }

    /** 本地 createElement 包装：与 market.js 的 mk 同语义，独立命名避开内联撞名。 */
    function vltMk(tag, props = {}, doc = null) {
      const node = (doc ?? document).createElement(tag)
      for (const [key, value] of Object.entries(props)) {
        if (value === undefined || value === null || value === false) continue
        if (key === 'text') node.textContent = String(value)
        else if (key === 'className') node.className = value
        else if (key === 'onClick') node.addEventListener('click', value)
        else if (key === 'type' || key === 'value') node.setAttribute(key, String(value))
        else node.setAttribute(key, String(value))
      }
      return node
    }


    // ===== src/client/theme.js =====
    /**
     * 主题令牌层（私有命名空间 `--dshh-*`）。
     *
     * 为什么要单独一层：面板原先直接写 `var(--dsw-alias-border, #3334)` /
     * `var(--dsw-alias-surface, #ffffff10)` —— 这两个令牌名**宿主里不存在**
     * （真实名是 `border-l1/l2/l3`、`bg-layer-1/2/3`、`bg-overlay`、`label-*`），
     * 于是永远走 fallback。fallback 全按深色写：`#ffffff10` 是「白上叠白」，
     * 浅色主题下卡片衬底直接消失，`#3334` 边框也几乎看不见。这就是
     * 「设置页白底上面板一片糊」的根因。
     *
     * 范式取自 dsh-prime-memory：组件样式只引自有令牌，自有令牌在
     * `:root`（浅）与 `body[data-ds-dark-theme]`（暗，宿主暗色开关）各定义一遍，
     * 值优先指向**宿主真实令牌**、fallback 才用自带色。
     *
     * 注入幂等：固定 id，二次调用只回读不重写（皮肤切换靠属性翻转，不动表）。
     */

    const THEME_ID = 'dsh-skill-harbor-theme';

    // 浅色：卡片是**真的白衬底**（bg-layer-2）+ lv1 投影，文字走 label-* 三档。
    // 名字必须带 thm 前缀：build-client 把所有模块顶层绑定内联进同一个 IIFE 作用域，
    // 裸 `LIGHT` / `BODY` 这类常见名会与别的模块撞成重复声明 SyntaxError。
    const THM_LIGHT = [
      '  --dshh-bg-card: var(--dsw-alias-bg-layer-2, #ffffff);',
      '  --dshh-bg-inset: var(--dsw-alias-bg-overlay, #eef1f6);',
      '  --dshh-bg-active: var(--dsw-alias-bg-layer-3, #e3e9f5);',
      '  --dshh-bg-hover: var(--dsw-alias-interactive-bg-hover, rgba(38,49,72,0.06));',
      '  --dshh-border: var(--dsw-alias-border-l2, rgba(0,0,0,0.12));',
      '  --dshh-border-strong: var(--dsw-alias-border-l3, rgba(0,0,0,0.20));',
      '  --dshh-text-1: var(--dsw-alias-label-primary, #0f1115);',
      '  --dshh-text-2: var(--dsw-alias-label-secondary, #61666b);',
      '  --dshh-text-3: var(--dsw-alias-label-tertiary, #6e7781);',
      '  --dshh-accent: #3d5be0;',
      '  --dshh-accent-fill: #3d5be0;',
      // 五态/判定色：文字色按浅底 AA（≥4.5:1）复选，底色只作薄涂不做主角
      '  --dshh-ok: #1a7f37;',
      '  --dshh-ok-bg: rgba(26,127,55,0.10);',
      '  --dshh-warn: #9a6700;',
      '  --dshh-warn-bg: rgba(154,103,0,0.12);',
      '  --dshh-danger: #c03028;',
      '  --dshh-danger-bg: rgba(192,48,40,0.10);',
      '  --dshh-info: #1f6feb;',
      '  --dshh-info-bg: rgba(31,111,235,0.10);',
      '  --dshh-muted: #6e7781;',
      '  --dshh-muted-bg: rgba(110,119,129,0.12);',
      '  --dshh-shadow-card: var(--dsw-shadow-lv1, 0 2px 4px 0 rgba(0,0,0,0.05));',
    ];

    // 暗色：同名令牌整体翻转，组件层一个字都不用改。
    const THM_DARK = [
      '  --dshh-bg-card: var(--dsw-alias-bg-layer-2, #2c2c2e);',
      '  --dshh-bg-inset: var(--dsw-alias-bg-layer-1, #232324);',
      '  --dshh-bg-active: var(--dsw-alias-bg-layer-3, #353638);',
      '  --dshh-bg-hover: var(--dsw-alias-interactive-bg-hover, rgba(255,255,255,0.08));',
      '  --dshh-border: var(--dsw-alias-border-l2, rgba(255,255,255,0.14));',
      '  --dshh-border-strong: var(--dsw-alias-border-l3, rgba(255,255,255,0.22));',
      '  --dshh-text-1: var(--dsw-alias-label-primary, #f9fafb);',
      '  --dshh-text-2: var(--dsw-alias-label-secondary, #cfd3d6);',
      '  --dshh-text-3: var(--dsw-alias-label-tertiary, #8892a6);',
      '  --dshh-accent: #7b90ff;',
      '  --dshh-accent-fill: #465ce8;',
      '  --dshh-ok: #4ade80;',
      '  --dshh-ok-bg: rgba(74,222,128,0.16);',
      '  --dshh-warn: #fbbf24;',
      '  --dshh-warn-bg: rgba(251,191,36,0.16);',
      '  --dshh-danger: #f87171;',
      '  --dshh-danger-bg: rgba(248,113,113,0.16);',
      '  --dshh-info: #60a5fa;',
      '  --dshh-info-bg: rgba(96,165,250,0.16);',
      '  --dshh-muted: #9aa4b2;',
      '  --dshh-muted-bg: rgba(154,164,178,0.18);',
      '  --dshh-shadow-card: var(--dsw-shadow-lv1, 0 2px 4px 0 rgba(0,0,0,0.30));',
    ];

    const THM_BODY = [
      // ⚠️ 必须挂 `body` 而不是 `:root`：真机（0.2.2-rc.5 farm 格）实测宿主的
      // `--dsw-alias-*` 定义在 **body** 上（`documentElement` 读到空串，`body` 读到 `#fff`）。
      // 自定义属性的 var() 在**声明所在元素**处代换 —— 挂 :root 会拿 html 的空值走兜底，
      // 永远接不上宿主真实色，暗色也追不上 body 上的覆写。
      'body {',
      ...THM_LIGHT,
      '}',
      // 特异度：body[attr] (0,1,1) > body (0,1,0)，暗色声明后置且必胜出。
      'body[data-ds-dark-theme] {',
      ...THM_DARK,
      '}',
    ].join('\n');

    /**
     * 幂等注入主题样式表。返回是否本次真的写了表（测试与诊断要看这个）。
     * document 缺失（SSR/测试未注入）时静默返回 false，不抛。
     */
    function ensureHarborTheme(d) {
      const doc = d ?? (typeof document === 'undefined' ? null : document)
      if (doc === null || doc === undefined) return false
      if (doc.getElementById(THEME_ID) !== null) return false
      const style = doc.createElement('style')
      style.id = THEME_ID
      style.textContent = THM_BODY
      ;(doc.head ?? doc.body ?? doc.documentElement).appendChild(style)
      return true
    }


    // ===== src/client/mount-sheet.js =====
    /**
     * dsh-skill-harbor — mount/root constraints shared with the panel sheet (0.10.0 slice).
     *
     * The panel is mounted through a `.dshh-mount` wrapper. The host slot renderer
     * wraps it in a `display:contents` div inside a flex column; without height/flex
     * rules the chain breaks and `.dshh-root` grows to content height, so a host
     * container with `overflow:hidden` clips the market with no scroller (desktop
     * symptom; webfarm rc.2 proved the fix by real CDP wheel 0→6144=max).
     * Own module = one slice source file, mirroring dsh-mcp-registry 0.3.94.
     */

    /** Mount + body rules spliced into the panel sheet. */
    const MOUNT_SHEET = [
      '.dshh-mount { box-sizing: border-box; display: flex; flex-direction: column; flex: 1 1 0%; min-width: 0; min-height: 0; height: 100%; width: 100%; }',
      '.dshh-mount > div { box-sizing: border-box; display: flex; flex-direction: column; flex: 1 1 auto; min-width: 0; min-height: 0; height: 100%; width: 100%; }',
      '.dshh-root { box-sizing: border-box; display: flex; flex-direction: column; gap: 12px; padding: 12px; font-size: 13px; color: var(--dshh-text-1); flex: 1 1 auto; min-height: 0; max-height: 100%; overflow: hidden; }',
      '.dshh-root > .dshh-body { flex: 1 1 auto; min-height: 0; overflow: auto; }',
    ]

    /** Inline fallback styles for the React mount container. */
    const MOUNT_INLINE_STYLE = { display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, minWidth: 0, width: '100%' }


    // ===== src/client/panel.js =====
    const defaultApi = api
    /**
     * 技能港湾面板（客户端半）。
     *
     * 无框架依赖：DSH 的 slots 只要求返回 DOM 节点。用原生 DOM 避免把 React
     * 打进插件包，也避免跨 React 根复用组件的样式事故。
     */

    // 分号必须有：下一行以 (function () { 开头，没有分号时 ASI 不会断句，
    // 解析成 'dsh-skill-harbor-style'(function(){...})() —— 直接
    // TypeError: "dsh-skill-harbor-style" is not a function（0.5.3 实测：
    // 本文件在浏览器里从来没能跑起来，这个分号是根因之一）。
    const CSS_ID = 'dsh-skill-harbor-style';

    /* __STAR_INLINE_BEGIN__ — 手写内联 star 面板（v1→v2→v3→v4 阶梯，_tools/star-row 计划）。
     * 本仓浏览器半边是手写 JS/无 TS 构建，插不进 star-row-copy.ts，故内联等价实现
     * （沿用 dsh-preset-doctor 先例）。STAR_GEN / STAR_VERSION 由 _tools/star-row/ladder.mjs
     * 每次发版改写：v1 = 话术+★CTA+×隐藏；v2 = 一行页脚点过即收；v3 = 两行页脚「我已支持」才收
     * （冻结版见 gens/inline.star-panel.v3.js）；v4 = 三动作描边胶囊 + v4.supported 键。
     * 契约由本仓 tests/star-panel.test.* 锁定（★/💬 跳转语义、写键、旧键不迁值、10 语）。 */
    (function () {
      var REPO_URL = "https://github.com/drscrewdriver/dsh-skill-harbor";
      var STAR_NS = "skill-harbor";
      var STAR_GEN = "v4"; /* ladder:gen */
      var STAR_VERSION = "0.9.100-rc.1"; /* ladder:ver */
      var LANGS = ["zh", "en", "ja", "ko", "fr", "de", "it", "ru", "es", "pt"];

      // 三代共享：GitHub 单色 mark（octicon 轮廓，fill 随 currentColor）。
      var MARK = "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577" +
        " 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7" +
        " 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07" +
        " 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332" +
        " -5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0" +
        " 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552" +
        " 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0" +
        " 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015" +
        " 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12";

      var ASK = {
        zh: "觉得省事了？一颗 Star 让工具被更多人看见", en: "Finding it handy? A star helps more people discover this tool",
        ja: "便利でしたら⭐で、このツールがもっと届きます", ko: "유용했다면 ⭐ 하나로 더 많은 사용자에게 닿습니다",
        fr: "Utile ? Une étoile aide cet outil à être découvert", de: "Nützlich? Ein Stern hilft dem Tool, gesehen zu werden",
        it: "Ti è utile? Una stella aiuta questo tool a farsi scoprire", ru: "Пригодилось? Звезда поможет большему числу людей узнать о tool",
        es: "¿Te resulta útil? Una estrella ayuda a que más gente lo descubra", pt: "Achou útil? Uma estrela ajuda mais pessoas a descobrir a ferramenta",
      };
      var CTA = { zh: "留颗 Star", en: "Star", ja: "スター", ko: "스타", fr: "Star", de: "Stern", it: "Stella", ru: "Звезда", es: "Estrella", pt: "Estrela" };
      var HIDE = { zh: "不再提示", en: "Dismiss", ja: "今後表示しない", ko: "다시 보지 않기", fr: "Masquer", de: "Ausblenden", it: "Nascondi", ru: "Скрыть", es: "Ocultar", pt: "Ocultar" };
      // v2/v3 页脚问句 + 两个动作 + v3 确认。
      var FASK = { zh: "觉得好用？", en: "Finding it useful?", ja: "お役に立っていますか？", ko: "유용한가요?", fr: "Utile ?", de: "Hilfreich?", it: "Ti è utile?", ru: "Полезно?", es: "¿Te resulta útil?", pt: "Achou útil?" };
      var STAR_TXT = { zh: "去 GitHub 点个 Star", en: "Star on GitHub", ja: "GitHub でスター", ko: "GitHub 에서 스타", fr: "Une étoile sur GitHub", de: "Stern auf GitHub", it: "Stella su GitHub", ru: "Звезда на GitHub", es: "Danos una estrella", pt: "Dê uma estrela no GitHub" };
      var ISSUE_TXT = { zh: "反馈建议 / 提 issue", en: "Feedback / open an issue", ja: "ご意見・不具合報告", ko: "피드백 / 이슈 열기", fr: "Retour / ouvrir un ticket", de: "Feedback / Issue öffnen", it: "Feedback / apri una issue", ru: "Отзыв / открыть issue", es: "Sugerencias / abrir issue", pt: "Feedback / abrir uma issue" };
      var SUPPORT_TXT = { zh: "我已支持", en: "Supported, thanks", ja: "サポートしました", ko: "지원했습니다", fr: "Déjà soutenu", de: "Unterstützt, danke", it: "Ho già supportato", ru: "Уже поддержал", es: "Ya lo apoyé", pt: "Já apoiei" };

      function lang() {
        var tag = (typeof document !== "undefined" && document.documentElement.lang) || "";
        var low = tag.toLowerCase();
        for (var i = 0; i < LANGS.length; i++) if (low.indexOf(LANGS[i]) === 0) return LANGS[i];
        return "en";
      }
      function repoSlug() {
        var m = REPO_URL.match(/github\.com\/([^/]+\/[^/#?]+)/);
        return m ? m[1] : "drscrewdriver";
      }
      function issuesUrl() { return REPO_URL.replace(/\/+$/, "") + "/issues/new"; }

      var K_V1 = "dsh.star." + STAR_NS + ".dismissed";
      var K_V2 = "dsh.star." + STAR_NS + ".v2.dismissed";
      var K_V3 = "dsh.star." + STAR_NS + ".v3.supported";
      var K_V4 = "dsh.star." + STAR_NS + ".v4.supported";
      function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
      function lsSet(k) { try { localStorage.setItem(k, "1"); } catch (e) {} }
      function lsRm(k) { try { if (localStorage.getItem(k) !== null) localStorage.removeItem(k); } catch (e) {} }

      function inject(d, id, css) {
        if (d.getElementById(id)) return;
        var s = d.createElement("style"); s.id = id; s.textContent = css; d.head.appendChild(s);
      }
      function mark(d) {
        var svg = d.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true");
        var p = d.createElementNS("http://www.w3.org/2000/svg", "path");
        p.setAttribute("fill", "currentColor"); p.setAttribute("d", MARK);
        svg.appendChild(p); return svg;
      }
      function neutralLink(d) {
        var a = d.createElement("a");
        a.className = "dsh-star-row"; a.href = REPO_URL; a.target = "_blank"; a.rel = "noreferrer";
        a.dataset.starNs = STAR_NS;
        a.appendChild(mark(d));
        var sp = d.createElement("span"); sp.textContent = repoSlug(); a.appendChild(sp);
        return a;
      }
      function footItem(d, tag, text, href) {
        var el = d.createElement(tag); el.className = "dsh-star-ask";
        if (tag === "a" && href) { el.href = href; el.target = "_blank"; el.rel = "noopener noreferrer"; }
        el.textContent = text; return el;
      }
      function footBtn(d, tag, text, href) {
        var el = d.createElement(tag); el.className = "dsh-star-btn";
        if (tag === "a" && href) { el.href = href; el.target = "_blank"; el.rel = "noopener noreferrer"; }
        if (tag === "button") el.type = "button";
        el.textContent = text; return el;
      }
      function dot(d) { var x = d.createElement("span"); x.className = "dsh-star-dot"; x.textContent = "·"; return x; }

      function render(d) {
        var L = lang();
        if (STAR_GEN === "v1") {
          var ROW_S = ".dsh-star-row-s{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;line-height:1.5;color:inherit;opacity:.75;margin-top:10px;padding-top:8px;border-top:1px solid var(--dsw-alias-border-l2,currentColor)}" +
            ".dsh-star-row-s:hover{opacity:1}.dsh-star-link{display:inline-flex;align-items:center;gap:6px;color:inherit;text-decoration:none}.dsh-star-link:hover{text-decoration:underline}.dsh-star-link svg{width:14px;height:14px;flex:none;display:block}" +
            ".dsh-star-row-s .dsh-star-ask{opacity:.85}.dsh-star-cta,.dsh-star-hide{font:inherit;font-size:11px;line-height:1;padding:4px 9px;border-radius:999px;border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer;flex:none;opacity:.7}" +
            ".dsh-star-hide{padding:4px 7px}.dsh-star-cta:hover,.dsh-star-hide:hover{opacity:1}.dsh-star-row{display:inline-flex;align-items:center;gap:7px;font-size:12px;color:inherit;text-decoration:none;opacity:.72}.dsh-star-row:hover{opacity:1;text-decoration:underline}.dsh-star-row svg{width:14px;height:14px;flex:none}";
          inject(d, "dsh-star-row-s-style", ROW_S);
          var link = neutralLink(d); link.className = "dsh-star-link";
          if (lsGet(K_V1) === "1") { link.className = "dsh-star-row"; return link; }
          var row = d.createElement("div"); row.className = "dsh-star-row-s";
          row.appendChild(link);
          row.appendChild(footItem(d, "span", ASK[L] || ASK.en));
          var cta = d.createElement("button"); cta.type = "button"; cta.className = "dsh-star-cta"; cta.textContent = "★ " + (CTA[L] || CTA.en);
          cta.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); link.click(); });
          row.appendChild(cta);
          var hide = d.createElement("button"); hide.type = "button"; hide.className = "dsh-star-hide"; hide.textContent = "×";
          hide.title = HIDE[L] || HIDE.en; hide.setAttribute("aria-label", HIDE[L] || HIDE.en);
          hide.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); lsSet(K_V1); if (row.parentNode) { link.className = "dsh-star-row"; row.parentNode.replaceChild(link, row); } });
          row.appendChild(hide);
          return row;
        }
        // v2 / v3 共用页脚样式
        var FOOT = ".dsh-star-foot{font-size:12px;line-height:1.6;color:inherit;opacity:.72;margin-top:10px}.dsh-star-foot:hover{opacity:1}" +
          ".dsh-star-foot .dsh-star-ver{opacity:.6;font-variant-numeric:tabular-nums}.dsh-star-foot .dsh-star-dot{opacity:.4}.dsh-star-foot a{color:inherit;text-decoration:none}.dsh-star-foot a:hover{text-decoration:underline}" +
          ".dsh-star-row{display:inline-flex;align-items:center;gap:7px;font-size:12px;color:inherit;text-decoration:none;opacity:.72}.dsh-star-row:hover{opacity:1;text-decoration:underline}.dsh-star-row svg{width:14px;height:14px;flex:none}";
        if (STAR_GEN === "v2") {
          inject(d, "dsh-star-foot-style", FOOT + ".dsh-star-foot{display:flex;align-items:center;gap:6px;flex-wrap:wrap}");
          var n2 = neutralLink(d);
          lsRm(K_V1); // v2 加载即清 v1 键，不迁值
          if (lsGet(K_V2) === "1") return n2;
          var r2 = d.createElement("div"); r2.className = "dsh-star-foot";
          var v2 = d.createElement("span"); v2.className = "dsh-star-ver"; v2.textContent = "v" + STAR_VERSION; r2.appendChild(v2);
          r2.appendChild(dot(d)); r2.appendChild(footItem(d, "span", FASK[L] || FASK.en));
          var st2 = footItem(d, "a", "⭐ " + (STAR_TXT[L] || STAR_TXT.en), REPO_URL);
          var is2 = footItem(d, "a", "💬 " + (ISSUE_TXT[L] || ISSUE_TXT.en), issuesUrl());
          r2.appendChild(st2); r2.appendChild(dot(d)); r2.appendChild(is2);
          var collapse2 = function () { lsSet(K_V2); if (r2.parentNode) { n2.className = "dsh-star-row"; r2.parentNode.replaceChild(n2, r2); } };
          st2.addEventListener("click", collapse2); is2.addEventListener("click", collapse2);
          return r2;
        }
        // v4（v3 结构 + 三动作描边胶囊；STAR_GEN 仍为 v3 的仓走本分支即升级为 v4 语义）
        inject(d, "dsh-star-foot-style", FOOT +
          ".dsh-star-foot{display:flex;flex-direction:column;align-items:flex-start;gap:6px;opacity:.85}.dsh-star-foot-line{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}" +
          ".dsh-star-foot .dsh-star-ask{opacity:.8}" +
          ".dsh-star-btn{display:inline-flex;align-items:center;gap:4px;flex:none;appearance:none;font:inherit;font-size:11px;line-height:1.5;padding:2px 10px;border-radius:999px;border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer;text-decoration:none;opacity:.75}" +
          ".dsh-star-btn:hover{opacity:1;background:rgba(127,127,127,.12);text-decoration:none}" +
          ".dsh-star-foot-collapsed{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;line-height:1.6;color:inherit;opacity:.72;margin-top:10px}" +
          ".dsh-star-foot-collapsed .dsh-star-row{display:inline-flex;align-items:center;gap:7px;color:inherit;text-decoration:none}" +
          ".dsh-star-foot-collapsed a{color:inherit;text-decoration:none}");
        var n3 = neutralLink(d);
        lsRm(K_V3); lsRm(K_V2); lsRm(K_V1); // v4 加载即清三旧键，不迁值
        var iss = issuesUrl();
        if (lsGet(K_V4) === "1") {
          var box = d.createElement("div"); box.className = "dsh-star-foot-collapsed";
          n3.className = "dsh-star-row"; box.appendChild(n3);
          box.appendChild(footBtn(d, "a", "💬 " + (ISSUE_TXT[L] || ISSUE_TXT.en), iss));
          return box;
        }
        var r3 = d.createElement("div"); r3.className = "dsh-star-foot";
        var l1 = d.createElement("div"); l1.className = "dsh-star-foot-line";
        var v3 = d.createElement("span"); v3.className = "dsh-star-ver"; v3.textContent = "v" + STAR_VERSION; l1.appendChild(v3);
        l1.appendChild(dot(d)); l1.appendChild(footItem(d, "span", FASK[L] || FASK.en));
        l1.appendChild(footBtn(d, "a", "⭐ " + (STAR_TXT[L] || STAR_TXT.en), REPO_URL));
        l1.appendChild(dot(d));
        var sup = d.createElement("button"); sup.type = "button"; sup.className = "dsh-star-btn dsh-star-support"; sup.textContent = SUPPORT_TXT[L] || SUPPORT_TXT.en;
        sup.addEventListener("click", function () {
          lsSet(K_V4);
          if (r3.parentNode) {
            var b = d.createElement("div"); b.className = "dsh-star-foot-collapsed";
            var nn = neutralLink(d); nn.className = "dsh-star-row"; b.appendChild(nn);
            b.appendChild(footBtn(d, "a", "💬 " + (ISSUE_TXT[L] || ISSUE_TXT.en), iss));
            r3.parentNode.replaceChild(b, r3);
          }
        });
        l1.appendChild(sup);
        var l2 = d.createElement("div"); l2.className = "dsh-star-foot-line";
        l2.appendChild(footBtn(d, "a", "💬 " + (ISSUE_TXT[L] || ISSUE_TXT.en), iss));
        r3.appendChild(l1); r3.appendChild(l2);
        return r3;
      }

      // 暴露给宿主挂载：返回一个 DOM 元素，由各仓设置卡卡尾 append。
      // 部分仓（如 skill-harbor）的单测会在 Node 里 import 本模块，无 window 时只定义不导出全局。
      var __starApi = { mount: function (doc) { return render(doc || (typeof document !== "undefined" ? document : null)); }, GEN: STAR_GEN, NS: STAR_NS };
      if (typeof window !== "undefined") window.__StarPanel = __starApi;
      if (typeof globalThis !== "undefined") globalThis.__StarPanel = __starApi;
    })();
    /* __STAR_INLINE_END__ */




    function injectStyles() {
      // 令牌表先落：下面所有 --dshh-* 全靠它解析，缺了它整片回落到 inherit。
      ensureHarborTheme()
      if (typeof document === 'undefined') return
      if (document.getElementById(CSS_ID) !== null) return
      const style = document.createElement('style')
      style.id = CSS_ID
      style.textContent = `
        /* 颜色一律只写 --dshh-*（theme.js 注入，浅/暗自动翻转）；
         * 裸 hex 与假令牌名在浅色皮肤上会整片失效 —— 见 theme.js 头注。 */
        /* 挂载高度链（真源 src/client/mount-sheet.js，0.10.0 切片） */
        ${MOUNT_SHEET.join("\n    ")}
        .dshh-tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--dshh-border); }
        .dshh-tab { padding: 6px 12px; cursor: pointer; border: none; background: transparent; color: var(--dshh-text-2); border-radius: 4px 4px 0 0; }
        .dshh-tab:hover { background: var(--dshh-bg-hover); }
        .dshh-tab[data-active="true"] { background: var(--dshh-bg-card); color: var(--dshh-text-1); font-weight: 600; box-shadow: inset 0 -2px 0 var(--dshh-accent); }
        .dshh-toolbar { display: flex; gap: 8px; align-items: center; flex-wrap: nowrap; }
        .dshh-spacer { flex: 1; }
        .dshh-table { width: 100%; border-collapse: collapse; }
        .dshh-table th, .dshh-table td { text-align: left; padding: 6px 8px; border-bottom: 1px solid var(--dshh-border); }
        .dshh-state { padding: 1px 6px; border-radius: 3px; font-size: 11px; }
        .dshh-state[data-state="editable"] { background: var(--dshh-ok-bg); color: var(--dshh-ok); }
        .dshh-state[data-state="provider-file"] { background: var(--dshh-warn-bg); color: var(--dshh-warn); }
        .dshh-state[data-state="virtual"] { background: var(--dshh-muted-bg); color: var(--dshh-muted); }
        .dshh-state[data-state="linked"] { background: var(--dshh-info-bg); color: var(--dshh-info); }
        .dshh-shadowed { opacity: 0.55; }
        .dshh-shadow-tag { font-size: 11px; color: var(--dshh-warn); }
        .dshh-btn { padding: 3px 8px; border-radius: 3px; border: 1px solid var(--dshh-border); background: var(--dshh-bg-card); color: inherit; cursor: pointer; }
        .dshh-btn:hover:not(:disabled) { background: var(--dshh-bg-hover); }
        .dshh-btn:disabled { opacity: 0.4; cursor: not-allowed; }
        .dshh-empty { padding: 24px; text-align: center; color: var(--dshh-text-3); }
        .dshh-verdict { padding: 1px 6px; border-radius: 3px; font-size: 11px; }
        .dshh-verdict[data-v="ok"] { background: var(--dshh-ok-bg); color: var(--dshh-ok); }
        .dshh-verdict[data-v="warn"] { background: var(--dshh-warn-bg); color: var(--dshh-warn); }
        .dshh-verdict[data-v="fail"] { background: var(--dshh-danger-bg); color: var(--dshh-danger); }
        .dshh-verdict[data-v="skipped"] { background: var(--dshh-muted-bg); color: var(--dshh-muted); }
        /* 卡片衬底：浅主题下这是真白卡 + lv1 投影（原先 transparent 等于没有）。 */
        .dshh-dup-panel { border: 1px solid var(--dshh-border); background: var(--dshh-bg-card); box-shadow: var(--dshh-shadow-card); border-radius: 8px; padding: 10px; margin-bottom: 12px; }
        .dshh-dup-heading { font-weight: 600; margin-bottom: 8px; color: var(--dshh-text-1); }
        .dshh-dup-group { margin-bottom: 10px; }
        .dshh-dup-group:last-child { margin-bottom: 0; }
        .dshh-dup-title { font-size: 12px; color: var(--dshh-text-3); margin-bottom: 4px; }
        .dshh-dup-row { display: flex; align-items: center; gap: 6px; padding: 3px 0; font-size: 12px; }
        .dshh-dup-meta { color: var(--dshh-text-3); }
        .dshh-dup-winner { color: var(--dshh-ok); font-weight: 600; }
        /* [hidden] 必须能真的藏起来：下面 .dshh-drop-row 等规则带作者样式的 display:flex，
         * 优先级高于 UA 的 [hidden]{display:none} —— 不补这条 !important，拖入区的
         * 「目标根/方式/应用/取消」会在还没预览时就摆在桌上（真机 desktop 看到的空下拉）。 */
        .dshh-root [hidden] { display: none !important; }
        .dshh-drop { border: 1px dashed var(--dshh-border-strong); background: var(--dshh-bg-card); box-shadow: var(--dshh-shadow-card); border-radius: 8px; padding: 10px; margin-bottom: 12px; display: flex; flex-direction: column; gap: 8px; }
        .dshh-drop-title { font-weight: 600; color: var(--dshh-text-1); }
        .dshh-drop-area { padding: 16px; text-align: center; border-radius: 6px; background: var(--dshh-bg-inset); color: var(--dshh-text-2); cursor: pointer; }
        .dshh-drop-area:hover, .dshh-drop-hot { outline: 2px solid var(--dshh-accent); color: var(--dshh-text-1); }
        .dshh-drop-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        .dshh-drop-input { flex: 1; min-width: 160px; padding: 4px 8px; border-radius: 4px; border: 1px solid var(--dshh-border); background: var(--dshh-bg-card); color: var(--dshh-text-1); }
        .dshh-drop-card { border: 1px solid var(--dshh-border); background: var(--dshh-bg-inset); border-radius: 6px; padding: 8px; font-size: 12px; }
        .dshh-drop-skill { padding: 2px 0; }
        .dshh-drop-findings, .dshh-drop-note { color: var(--dshh-text-3); }
        .dshh-drop-warns { margin: 4px 0; padding-left: 18px; color: var(--dshh-warn); }
        .dshh-drop-msg { min-height: 16px; font-size: 12px; color: var(--dshh-text-2); }
        .dshh-btn-primary { border-color: var(--dshh-accent); color: var(--dshh-accent); font-weight: 600; }
        .dshh-btn-primary:hover:not(:disabled) { background: var(--dshh-accent); color: #fff; }
        .dshh-market { display: flex; flex-direction: column; gap: 10px; }
        .dshh-market .dshh-input, .dshh-market .dshh-select { padding: 4px 8px; border-radius: 4px; border: 1px solid var(--dshh-border); background: var(--dshh-bg-card); color: var(--dshh-text-1); }
        .dshh-market-status { font-size: 11px; color: var(--dshh-text-3); }
        .dshh-market-list { display: flex; flex-direction: column; gap: 6px; }
        .dshh-market-row { border: 1px solid var(--dshh-border); background: var(--dshh-bg-card); box-shadow: var(--dshh-shadow-card); border-radius: 8px; padding: 8px; display: flex; flex-direction: column; gap: 4px; }
        .dshh-market-name { display: flex; gap: 6px; align-items: baseline; flex-wrap: wrap; }
        .dshh-market-badges { display: flex; gap: 4px; flex-wrap: wrap; }
        .dshh-market-desc { font-size: 12px; color: var(--dshh-text-2); }
        .dshh-market-detail { border: 1px solid var(--dshh-border); background: var(--dshh-bg-inset); border-radius: 6px; padding: 8px; }
        .dshh-market-body { max-height: 320px; overflow: auto; white-space: pre-wrap; font-size: 11px; margin: 0; }
        .dshh-mkt-preview { border: 1px solid var(--dshh-border); border-left: 3px solid var(--dshh-accent); background: var(--dshh-bg-card); box-shadow: var(--dshh-shadow-card); border-radius: 8px; padding: 8px; display: flex; flex-direction: column; gap: 4px; }
        .dshh-mkt-preview-head { display: flex; gap: 6px; align-items: baseline; flex-wrap: wrap; font-size: 12px; }
        .dshh-mkt-preview-list { margin: 0; padding-left: 18px; font-size: 11px; color: var(--dshh-text-2); }
        .dshh-mkt-warns { margin: 2px 0; padding-left: 18px; font-size: 11px; color: var(--dshh-warn); }
        .dshh-mkt-actions { display: flex; gap: 6px; align-items: center; }
        .dshh-market-installs { display: flex; flex-direction: column; gap: 6px; border-top: 1px solid var(--dshh-border); padding-top: 8px; }
        .dshh-state-unknown { background: var(--dshh-muted-bg); color: var(--dshh-muted); }
        .dshh-vault { display: flex; flex-direction: column; gap: 10px; }
        .dshh-vault .dshh-select { padding: 4px 8px; border-radius: 4px; border: 1px solid var(--dshh-border); background: var(--dshh-bg-card); color: var(--dshh-text-1); }
        .dshh-vault-matrix { overflow-x: auto; }
        .dshh-vault-table th { white-space: nowrap; font-size: 11px; color: var(--dshh-text-3); }
        .dshh-vault-col { text-align: center !important; }
        .dshh-vault-table td { vertical-align: top; }
        .dshh-vault-cell { padding: 1px 6px; border-radius: 3px; font-size: 11px; }
        .dshh-vault-cell[data-state="direct"] { background: var(--dshh-ok-bg); color: var(--dshh-ok); }
        .dshh-vault-cell[data-state="shadow"] { background: var(--dshh-info-bg); color: var(--dshh-info); }
        .dshh-vault-cell[data-state="missing"] { background: var(--dshh-muted-bg); color: var(--dshh-muted); }
        .dshh-vault-cell[data-state="dangling"] { background: var(--dshh-danger-bg); color: var(--dshh-danger); }
        .dshh-vault-cell[data-state="occupied"] { background: var(--dshh-warn-bg); color: var(--dshh-warn); }
        .dshh-vault-tag { font-size: 11px; color: var(--dshh-text-3); margin-left: 4px; }
        .dshh-vault-source-label { font-size: 11px; color: var(--dshh-text-3); margin-left: 6px; }
        .dshh-vault-source { display: inline-block; font-size: 11px; margin-left: 3px; padding: 0 5px; border-radius: 999px; border: 1px solid var(--dshh-border); background: var(--dshh-bg-inset); color: var(--dshh-text-2); }
        .dshh-vault-name { font-weight: 600; color: var(--dshh-text-1); }
        .dshh-vault-plan { border: 1px solid var(--dshh-border); border-left: 3px solid var(--dshh-accent); background: var(--dshh-bg-card); box-shadow: var(--dshh-shadow-card); border-radius: 8px; padding: 8px; display: flex; flex-direction: column; gap: 4px; }
      `
      document.head.appendChild(style)
    }

    function el(tag, props = {}, children = []) {
      const node = document.createElement(tag)
      for (const [key, value] of Object.entries(props)) {
        if (key === 'className') node.className = value
        else if (key.startsWith('data-')) node.setAttribute(key, value)
        else if (key === 'text') node.textContent = value
        else if (key === 'onClick') node.addEventListener('click', value)
        else node.setAttribute(key, value)
      }
      for (const child of children) node.append(child)
      return node
    }

    /**
     * 创建面板。返回 { node, destroy }。
     * @param {{ lang?: string }} options
     */
    function createPanel(options = {}) {
      const lang = options.lang ?? 'zh'
      const t = dict(lang)
      // 真源仍是模块级 api；开注入点只为让单测能拿假服务端复现启动竞态
      const api = options.api ?? defaultApi
      const retryDelayMs = options.retryDelayMs ?? 1_200

      injectStyles()

      let tab = 'overview'
      let state = { skills: [], duplicates: [], totals: {}, disabled: [], roots: [], audit: null, budget: null, error: null }
      let destroyed = false

      const root = el('div', { className: 'dshh-root' })
      const tabsBar = el('div', { className: 'dshh-tabs' })
      const body = el('div', { className: 'dshh-body' })
      // 拖入区（rc.3）：挂在 overview 顶部；refresh 为函数声明，提升可用
      const dropzone = createDropzone({ api, t, refresh })
      // 市场区（`0.9.0-rc.0`）：只读目录浏览，首次切到该 tab 时才拉
      const market = createMarketSection({ api, t, lang })
      let marketLoaded = false
      // 统筹区（`0.9.0-rc.7`）：跨 agent 矩阵 + 收编向导；后端路由 0.8.0-rc.0/rc.1 就有，此前前端零入口
      const vault = createVaultSection({ api, t })
      let vaultLoaded = false

      const tabs = [
        ['overview', t.tabOverview],
        ['audit', t.tabAudit],
        ['budget', t.tabBudget],
        ['market', t.tabMarket],
        ['vault', t.tabVault],
      ]

      function renderTabs() {
        tabsBar.replaceChildren(
          ...tabs.map(([id, label]) =>
            el('button', {
              className: 'dshh-tab',
              'data-active': String(tab === id),
              text: label,
              onClick: () => {
                tab = id
                void refresh()
              },
            }),
          ),
        )
      }

      function renderOverview() {
        const hasSkills = state.skills.length > 0
        const hasDisabled = Array.isArray(state.disabled) && state.disabled.length > 0
        const parts = [dropzone.node]
        if (!hasSkills && !hasDisabled) {
          parts.push(el('div', { className: 'dshh-empty', text: t.noSkills }))
          return el('div', {}, parts)
        }

        parts.push(hasSkills && state.duplicates.length > 0 ? renderDuplicates() : el('span', {}))
        parts.push(hasSkills ? renderTable() : el('span', {}))
        // 禁用库：入口搬进 .disabled/ 后不在上面的列表里，单独区块给出「取消禁用 / 清理入口」
        parts.push(renderDisabled())
        return el('div', {}, parts)
      }

      /**
       * 禁用库区块（rc.0）：列出各根 `.disabled/` 里的条目，给恢复（enable，move 回）与
       * 清理（DELETE /link/disabled，永久删）。标 unknown-disabled（无 tombstone 迁移）与
       * orphan（链接目标已失效）。
       */
      function renderDisabled() {
        const list = state.disabled
        if (!Array.isArray(list) || list.length === 0) return el('span', {})

        const rows = list.map(entry => {
          const label = entry.name || entry.dirName
          const handle = entry.name || entry.dirName
          const badges = []
          if (entry.unknown === true) {
            badges.push(el('span', { className: 'dshh-state', 'data-state': 'unknown', text: t.disabledUnknown }))
          }
          if (entry.mode === 'link' && !entry.targetRealpath) {
            badges.push(el('span', { className: 'dshh-state', 'data-state': 'orphan', text: t.disabledOrphan }))
          }
          return el('tr', {}, [
            el('td', { text: label }),
            el('td', { text: entry.mode === 'link' ? t.disabledModeLink : t.disabledModeCopy }),
            el('td', {}, badges.length > 0 ? badges : [el('span', { text: '—' })]),
            el('td', {}, [
              el('button', {
                className: 'dshh-btn',
                text: t.actionRestore,
                onClick: async () => {
                  try {
                    await api.enableLink(handle)
                    await refresh()
                  } catch (error) {
                    state.error = error.message
                    render()
                  }
                },
              }),
              document.createTextNode(' '),
              el('button', {
                className: 'dshh-btn',
                text: t.actionClearDisabled,
                onClick: async () => {
                  if (!window.confirm(t.clearDisabledConfirm)) return
                  try {
                    await api.clearDisabled(handle)
                    await refresh()
                  } catch (error) {
                    state.error = error.message
                    render()
                  }
                },
              }),
            ]),
          ])
        })

        return el('div', { className: 'dshh-dup-panel' }, [
          el('div', { className: 'dshh-dup-heading', text: t.disabledSection }),
          el('table', { className: 'dshh-table' }, [el('tbody', {}, rows)]),
        ])
      }

      /**
       * 遮蔽关系树：一组同名技能按 rank 升序竖排，
       * 胜者标「胜出」，其余标注被谁压住。
       */
      function renderDuplicates() {
        const groups = state.duplicates.map(group => {
          // 从 skills 里捞出该组的全部条目（list 已按 rank 排序）
          const entries = state.skills
            .filter(skill => skill.name.toLowerCase() === group.name.toLowerCase())
            .sort((a, b) => a.rank - b.rank)

          const rows = entries.map((skill, index) => {
            const isWinner = index === 0
            return el('div', {
              className: isWinner ? 'dshh-dup-row' : 'dshh-dup-row dshh-shadowed',
              style: `padding-left:${index * 16}px`,
            }, [
              el('span', { text: isWinner ? '▼ ' : '  └ ' }),
              el('span', { text: `${skill.name} ` }),
              el('span', { className: 'dshh-dup-meta', text: `${sourceLabel(t, skill.source)} (rank ${skill.rank})` }),
              isWinner
                ? el('span', { className: 'dshh-dup-winner', text: ` — ${t.winner}` })
                : el('span', { className: 'dshh-shadow-tag', text: ` — ${t.shadowedBy}` }),
            ])
          })

          return el('div', { className: 'dshh-dup-group' }, [
            el('div', { className: 'dshh-dup-title', text: `${t.duplicateGroup}: ${group.name}` }),
            ...rows,
          ])
        })

        return el('div', { className: 'dshh-dup-panel' }, [
          el('div', { className: 'dshh-dup-heading', text: t.duplicateGroup }),
          ...groups,
        ])
      }

      function renderTable() {
        const rows = state.skills.map(skill => {
          // 松散判空：缺键的条目（旧服务端 / 假回包）也给读成未遮蔽。
          // 写 `!== null` 时 `undefined !== null` 为真 → 下一行直接读 undefined.source 抛穿整张表。
          const shadowed = skill.shadowedBy != null
          const cells = [
            el('td', { text: skill.name }),
            el('td', { text: sourceLabel(t, skill.source) }),
            el('td', { text: String(skill.rank) }),
            el('td', {}, [
              el('span', {
                className: 'dshh-state',
                'data-state': skill.fileState,
                text: FILE_STATE_LABEL[skill.fileState] ?? skill.fileState,
              }),
            ]),
            el('td', { text: skill.modelInvocable ? '✓' : '—' }),
            el('td', { text: String(skill.announcementChars) }),
            el('td', {}, [
              shadowed
                ? el('span', { className: 'dshh-shadow-tag', text: `${t.shadowedBy}: ${skill.shadowedBy.source}` })
                : buildActions(skill),
            ]),
          ]
          return el('tr', { className: shadowed ? 'dshh-shadowed' : '' }, cells)
        })

        return el('div', {}, [
          el('table', { className: 'dshh-table' }, [
            el('thead', {}, [
              el('tr', {}, [
                el('th', { text: t.colName }),
                el('th', { text: t.colSource }),
                el('th', { text: t.colRank }),
                el('th', { text: t.colState }),
                el('th', { text: t.colModel }),
                el('th', { text: t.colChars }),
                el('th', { text: t.colActions }),
              ]),
            ]),
            el('tbody', {}, rows),
          ]),
        ])
      }

      function buildActions(skill) {
        // 链接态：只提供「禁用」（move 进 .disabled/）+「删除链接」。绝不提供内容写入。
        // 禁用后的条目从列表消失，改由「禁用库」区块承载恢复/清理。
        if (skill.fileState === 'linked') {
          if (skill.canDisable !== true) return el('span', {})
          const deleteBtn = el('button', {
            className: 'dshh-btn',
            text: t.actionDeleteLink,
            onClick: async () => {
              // 确认文案必须强调「只删链接，不删目标」（R1 语义约束）
              if (!window.confirm(t.linkDeleteConfirm)) return
              try {
                await api.deleteLink(skill.name)
                await refresh()
              } catch (error) {
                state.error = error.message
                render()
              }
            },
          })
          return el('span', {}, [
            el('button', {
              className: 'dshh-btn',
              text: t.actionDisableLink,
              onClick: async () => {
                if (!window.confirm(t.linkDisableConfirm)) return
                try {
                  await api.disableLink(skill.name)
                  await refresh()
                } catch (error) {
                  state.error = error.message
                  render()
                }
              },
            }),
            document.createTextNode(' '),
            deleteBtn,
            el('span', { className: 'dshh-shadow-tag', text: skill.linkTarget ? ` → ${skill.linkTarget}` : '' }),
          ])
        }

        // provider-file / virtual 一律不渲染写控件
        if (!skill.writable) return el('span', {})

        const toggle = el('button', {
          className: 'dshh-btn',
          text: skill.modelInvocable ? t.actionDisable : t.actionEnable,
          onClick: async () => {
            try {
              await api.setEnabled(skill.path, !skill.modelInvocable)
              await refresh()
            } catch (error) {
              state.error = error.message
              render()
            }
          },
        })

        const remove = el('button', {
          className: 'dshh-btn',
          text: t.actionDelete,
          onClick: async () => {
            if (!window.confirm(t.deleteConfirm)) return
            try {
              await api.remove(skill.path)
              await refresh()
            } catch (error) {
              state.error = error.message
              render()
            }
          },
        })

        return el('span', {}, [toggle, document.createTextNode(' '), remove])
      }

      function renderAudit() {
        if (state.audit === null) return el('div', { className: 'dshh-empty', text: t.loading })
        const rows = state.audit.results.map(result =>
          el('tr', {}, [
            el('td', { text: result.name }),
            el('td', {}, [el('span', { className: 'dshh-verdict', 'data-v': result.verdict, text: verdictLabel(t, result.verdict) })]),
            el('td', {
              text: result.findings.map(f => `${f.rule} ${f.message}`).join('; ') || result.reason || '',
            }),
          ]),
        )
        const totals = state.audit.totals
        return el('div', {}, [
          el('div', { className: 'dshh-toolbar' }, [
            el('span', { text: `${t.auditOk}: ${totals.ok}` }),
            el('span', { text: `${t.auditWarn}: ${totals.warn}` }),
            el('span', { text: `${t.auditFail}: ${totals.fail}` }),
            el('span', { text: `${t.auditSkipped}: ${totals.skipped}` }),
          ]),
          el('table', { className: 'dshh-table' }, [
            el('thead', {}, [el('tr', {}, [
              el('th', { text: t.colName }),
              el('th', { text: t.tabAudit }),
              el('th', { text: t.colActions }),
            ])]),
            el('tbody', {}, rows),
          ]),
        ])
      }

      function renderBudget() {
        if (state.budget === null) return el('div', { className: 'dshh-empty', text: t.loading })
        const budget = state.budget
        return el('div', {}, [
          el('div', { className: 'dshh-toolbar' }, [
            el('span', { text: `${t.budgetTotal}: ${budget.total} chars` }),
            el('span', { text: `${t.budgetAnnounced}: ${budget.announcedTotal} chars (${budget.announcedCount})` }),
            el('span', { text: `${t.budgetSkipped}: ${budget.skippedTotal} chars (${budget.skippedCount})` }),
          ]),
          budget.overLimit.length > 0
            ? el('ul', {}, budget.overLimit.map(row =>
                el('li', { text: `${row.name}: ${row.chars} > ${budget.perSkillLimit} (${t.budgetOverLimit})` }),
              ))
            : el('span', {}),
        ])
      }

      function render() {
        if (destroyed) return
        renderTabs()
        body.replaceChildren(
          state.error !== null ? el('div', { className: 'dshh-empty', text: state.error }) : el('span', {}),
          tab === 'overview' ? renderOverview()
            : tab === 'audit' ? renderAudit()
            : tab === 'budget' ? renderBudget()
            : tab === 'market' ? market.node
            : vault.node,
        )
      }

      /**
       * 总览取数。**成功且拿到条目才回 true**（供首屏重试判定）。
       * 异常只记进 `state.error` 不外抛 —— 否则首屏重试会被外层 catch 提前掉掉。
       */
      async function fetchOverview() {
        try {
          const [data, disabledInfo] = await Promise.all([
            api.list(),
            // 禁用库是独立清单（数组）；取不到不影响列表（降级为空）
            api.listDisabled().catch(() => ({ disabled: [] })),
          ])
          state.skills = data.skills ?? []
          state.disabled = Array.isArray(disabledInfo?.disabled) ? disabledInfo.disabled : []
          state.duplicates = data.duplicates ?? []
          state.totals = data.totals ?? {}
          // 根清单交给拖入区：目标根下拉在首次预览前就得有内容（/list 本地读盘，零网络）
          state.roots = Array.isArray(data.roots) ? data.roots : []
          dropzone.setRoots(state.roots)
          state.error = null
          return state.skills.length > 0
        } catch (error) {
          state.error = error?.message ?? String(error)
          return false
        }
      }

      async function refresh() {
        state.error = null
        render()
        try {
          if (tab === 'overview') {
            // 首屏竞态：面板可能 mount 得比宿主路由就绪更早（Electron 下还要等 dsh-app:// 协议
            // 处理器挂上），那一次 /list 要么挂住要么回空表 —— 真机表现为「没有找到技能」且
            // 不报错。给三次有界重试：拿到条目就停，确实没条目也只是多等两拍。
            for (let attempt = 0; attempt < 3; attempt += 1) {
              if (await fetchOverview()) break
              if (attempt < 2) await new Promise(resolve => setTimeout(resolve, retryDelayMs))
            }
          } else if (tab === 'audit') {
            state.audit = await api.audit()
          } else if (tab === 'market') {
            // 市场区自管内部状态；首次进入才拉（缓存命中时后端零网络）。
            // 闸门只能在**成功之后**关：market.load() 自己吞异常从不抛，把置位写在 await 之前
            // 等于「试过一次就永不重试」——启动期抢跑失败一次就永久停在「加载中…」、切 tab 也救不回来
            // （真机 desktop 才暴露，农场格因为都是等宿主就绪后才开面板，从没踩到）。
            if (!marketLoaded) marketLoaded = await market.load()
          } else if (tab === 'vault') {
            // 同市场区：闸门只能在成功后关，失败时切回该 tab 还能重试
            if (!vaultLoaded) vaultLoaded = await vault.load()
          } else {
            state.budget = await api.budget()
          }
        } catch (error) {
          state.error = error.message
        }
        render()
      }

      root.append(tabsBar, body)
      // star 快车道行（内联手写，_tools/star-row 阶梯；改本段无效，回 gens/inline.star-panel.js 真源）
      try {
        const starApi = (typeof window !== "undefined" && window.__StarPanel) || (typeof globalThis !== "undefined" && globalThis.__StarPanel)
        if (starApi) { const n = starApi.mount(); if (n) root.append(n) }
      } catch (e) { /* 面板挂载失败不影响主功能 */ }
      void refresh()

      return {
        node: root,
        destroy() {
          destroyed = true
          root.remove()
        },
      }
    }

    function sourceLabel(t, source) {
      const map = {
        'project-dsh': t.sourceProjectDsh,
        'project-agents': t.sourceProjectAgents,
        runtime: t.sourceRuntime,
        custom: t.sourceCustom,
        'user-dsh': t.sourceUserDsh,
        'user-agents': t.sourceUserAgents,
        bundled: t.sourceBundled,
      }
      return map[source] ?? source
    }

    function verdictLabel(t, verdict) {
      const map = { ok: t.auditOk, warn: t.auditWarn, fail: t.auditFail, skipped: t.auditSkipped }
      return map[verdict] ?? verdict
    }


    // ===== src/client/lang.js =====
    /**
     * 界面语言探测。
     *
     * 宿主把多个语种打包进同一份产物，运行期按**宿主实际界面语言**挑字典：
     * `document.documentElement.lang` 优先（宿主切换语言时会更新它），其次浏览器
     * `navigator.language`；命中不到一律回落 zh。
     */

    function knownBase(raw) {
      const base = String(raw ?? '').trim().toLowerCase().split(/[-_]/)[0]
      if (base !== '' && Object.prototype.hasOwnProperty.call(LOCALES, base)) return base
      return ''
    }

    function detectLang() {
      try {
        const htmlTag = typeof document !== 'undefined' && document.documentElement
          ? String(document.documentElement.lang ?? '')
          : ''
        const navTag = typeof navigator !== 'undefined' && navigator && navigator.language
          ? String(navigator.language)
          : ''
        return knownBase(htmlTag) || knownBase(navTag) || 'zh'
      } catch {
        /* 非浏览器环境（node --test / SSR）走回落 */
      }
      return 'zh'
    }

    /**
     * 订阅界面语言变化（宿主切换语言会改 `<html lang>`），返回解绑函数。
     * 没有 DOM/MutationObserver 的环境是安全的 no-op。
     */
    function subscribeLangChange(listener) {
      if (typeof listener !== 'function') return () => {}
      if (typeof document === 'undefined' || typeof MutationObserver !== 'function' || !document.documentElement) return () => {}
      let last = detectLang()
      const check = () => {
        const next = detectLang()
        if (next === last) return
        last = next
        try { listener(next) } catch { /* 监听器抛不能拖垮界面 */ }
      }
      const observer = new MutationObserver(check)
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] })
      const win = typeof window !== 'undefined' ? window : undefined
      win?.addEventListener?.('languagechange', check)
      return () => {
        try { observer.disconnect() } catch { /* ignore */ }
        win?.removeEventListener?.('languagechange', check)
      }
    }


    // ===== src/client/diag.js =====
    /**
     * 向 host 落盘一条诊断记录。
     *
     * 宿主只在**崩溃时**才抓 renderer console（正常运行时 console.info/warn 无处可查），
     * 所以 client 侧「slot 到底注册没有」「panel 到底挂上没有」只能靠这条通道自证。
     * 任何失败都被吞掉：诊断绝不能影响主功能。
     */
    function report(stage, detail) {
      try {
        const url = new URL('dsh-skill-harbor/api/diag', document.baseURI).href
        let boot = null
        try {
          const b = typeof window !== 'undefined' ? window.__DSH_BOOT__ : undefined
          if (b !== null && typeof b === 'object') {
            // 真实 boot 图是 {rev, release, entries, batches}（rc.2 诊断已确认），
            // 不是 modules/plugins。这里如实读 entries。
            const rows = Array.isArray(b.entries) ? b.entries : []
            boot = {
              keys: Object.keys(b).slice(0, 20),
              entryCount: rows.length,
              hasSelf: rows.some(r => r?.id === 'dsh-skill-harbor'),
              selfRow: rows.find(r => r?.id === 'dsh-skill-harbor') ?? null,
              selfInject: rows.find(r => r?.id === 'dsh-skill-harbor')?.inject ?? null,
            }
          }
        } catch {
          boot = 'probe-failed'
        }
        const payload = JSON.stringify({
          stage,
          hasSlots: detail?.hasSlots,
          inject: detail?.inject,
          error: detail?.error,
          extra: detail?.extra,
          boot,
        })
        // 写方法必须带自定义头（与 host 侧 CSRF 闸对齐）
        void fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-dsh-skill-harbor': '1' },
          credentials: 'same-origin',
          body: payload,
        }).catch(() => {})
      } catch {
        /* 诊断失败不抛 */
      }
    }


    // ===== src/client/mount.js =====
    /**
     * 槽位挂载件。
     *
     * 宿主槽位的 render 必须返回 ReactNode（`packages/client/ui-slots/src/index.ts:16`
     * 直接 import type { ReactNode }）——裸 DOM 节点不能当返回值。所以这里套一层
     * 极薄组件：React 负责生命周期，panel 的裸 DOM 塞进 ref 容器。
     * 宿主切换界面语言时 `<html lang>` 变化会重建 panel（detectLang 优先读它）。
     */

    /** 挂载裸 DOM 面板，并在宿主语言切换时用新字典重建。 */
    function mountLocalePanel(node, makePanel, tag) {
      let panel = null
      let stopped = false
      const mount = () => {
        if (stopped) return
        try {
          panel = makePanel({ lang: detectLang() })
          node.append(panel.node)
          report(tag, { extra: { children: node.childElementCount ?? 1 } })
        } catch (error) {
          panel = null
          report(tag === 'mounted' ? 'error' : 'settings-section:error', { error: String(error?.stack ?? error?.message ?? error).slice(0, 400) })
        }
      }
      mount()
      const off = subscribeLangChange(() => {
        const old = panel
        panel = null
        try { old?.destroy() } catch { /* ignore */ }
        try { node.replaceChildren() } catch { /* ignore */ }
        mount()
      })
      return () => {
        stopped = true
        off()
        try { panel?.destroy() } catch { /* ignore */ }
        try { node.replaceChildren() } catch { /* ignore */ }
      }
    }

    function HarborPanel() {
      const host = React.useRef(null)

      React.useEffect(() => {
        const node = host.current
        if (node === null || node === undefined) {
          report('no-node', { error: 'useRef 未挂到返回元素上' })
          return undefined
        }
        return mountLocalePanel(node, options => createPanel(options), 'mounted')
      }, [])

      // ⚠️ ref 必须真的挂到返回的元素上：曾经漏了这一项，host.current 恒为 null，
      // useEffect 第一行就 return → panel 永不挂载，而 slot 注册本身是成功的
      // （宿主 section[data-plugin-config] 存在但内容为空，表现为「设置面不存在」）。
      // 容器自身也是高度链一环，内联兜底（真源 mount-sheet.js；宿主样式表被覆盖时仍成立）
      return React.createElement('div', { className: 'dshh-mount', ref: host, style: MOUNT_INLINE_STYLE })
    }

    /**
     * 设置侧栏独立节（R2，照 dsh-browser-cdp 的 settings.section 写法）。
     *
     * 与 HarborPanel 同构：内嵌同一份 createPanel() 裸 DOM 面板。
     * 两处同时挂载会有两份 refresh() 轮询 —— injectStyles 按 CSS_ID 幂等，安全；
     * destroy 由 useEffect cleanup 保证（findings 风险1）。
     * ⚠️ 同样必须挂 ref（rc.6 事故：slot 注册成功 ≠ 面板渲染成功）。
     */
    function HarborSettingsSection() {
      const host = React.useRef(null)

      React.useEffect(() => {
        const node = host.current
        if (node === null || node === undefined) {
          report('settings-section:no-node', { error: 'useRef 未挂到返回元素上' })
          return undefined
        }
        return mountLocalePanel(node, options => createPanel(options), 'settings-section:mounted')
      }, [])

      return React.createElement('div', { className: 'dshh-mount dshh-settings-mount', ref: host })
    }


    // ===== src/client/row-icon.js =====
    /**
     * 港湾图标（0.9.79 切片）：行图标与设置导航图标共用一份 path。
     *
     * 宿主契约（VERIFIED@0.3.0-rc.2）：`sidebar.panellist` 是**行图标** list（16/18px，
     * `ui-sidebar/src/client/PanelIcon.tsx` 把注册项画进行里的 `span.panelGlyph`）。
     * 面板本体只进 `main`，行里只拿 `HarborRowIcon`。
     *
     * ⚠️ style 必须是**对象**：这里跑的是宿主共享模块表里的真 React，
     * 传字符串 style 在 commit 期行为不可靠（轻则整条丢弃）。
     */

    /**
     * 港湾图形（罗盘指针，fill 随 currentColor 自适应主题）。
     * 行图标与设置导航图标共用一份 path，只有「选中时是否染强调色」不同。
     */
    function harborGlyph(props, tonedActive) {
      const size = typeof props?.size === 'number' && props.size > 0 ? props.size : 16
      const active = props?.active === true
      return React.createElement('span', {
        style: {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          lineHeight: 0,
          color: tonedActive === true && active ? 'var(--dshh-accent)' : undefined,
        },
      }, [
        React.createElement('svg', {
          key: 'svg',
          viewBox: '0 0 24 24',
          width: size,
          height: size,
          'aria-hidden': 'true',
        }, [
          React.createElement('path', {
            key: 'p',
            fill: 'currentColor',
            d: 'M12 2a10 10 0 100 20 10 10 0 000-20zm0 2a8 8 0 110 16 8 8 0 010-16zm3.5 4.5l-6.2 2.8a1 1 0 00-.5.5l-2.8 6.2 6.2-2.8a1 1 0 00.5-.5l2.8-6.2zM12 13a1 1 0 110-2 1 1 0 010 2z',
          }),
        ]),
      ])
    }

    /**
     * 设置节导航图标（settings.section.icon 槽）。
     *
     * 宿主契约（VERIFIED@0.2.2-rc.5 / 0.2.3-alpha.1）：
     *   `ui-settings-general/src/client/SettingsRoot.tsx` 里
     *   `renderSlot('settings.section.icon', { size: 16, active: row.id === active },
     *            { only: row.id, fallback: navIcon(row.id) })`
     * —— 注册的 `id` 必须等于 `settings.section` 的 id（本插件 = 包名），否则永不渲染；
     * 席位 spec 带 `inline: true`，收的是**组件函数**（宿主自己的 spec 用
     * `function SectionIcon({size, active})` 直接吃 props）。
     */
    function HarborSettingsIcon(props) {
      return harborGlyph(props, true)
    }

    /**
     * 侧栏面板行图标（`sidebar.panellist` 槽）。
     *
     * 宿主契约（VERIFIED@0.3.0-rc.2 真机 DOM）：`ui-sidebar/src/client/PanelIcon.tsx`
     *   `renderSlot('sidebar.panellist', { size: wide ? 16 : 18, active }, { only: id })`
     * 把这条 list 的注册项画进行里的 `span.panelGlyph`（aria-hidden，16/18px）——
     * 它**只是行图标**，行标题由 layout 的面板元数据给。整块面板只能挂 `main` 席位。
     * 颜色不染强调色：行图标跟着行文字色（currentColor），选中态由宿主行样式负责。
     */
    function HarborRowIcon(props) {
      return harborGlyph(props, false)
    }


    // ===== src/client/seat-retry.js =====
    /**
     * dsh-skill-harbor — 席位安装背后的有界自愈循环（0.9.77 切片）。
     *
     * 宿主线的槽位是**后声明**的：插件 apply() 先跑，layout/sidebar 之后才把
     * `main` 与 `sidebar.panellist` 发出来。所以在安装时判一次形态，真宿主上恒为
     * `none`，面板永远不挂载。本模块补上这段窗口：调用方给出一个「是否已定形」的
     * step，这里按时间重试，直到定形或预算用尽。
     */

    /** 定形为 footer/none 之前最多重试几次。 */
    const RETRY_ATTEMPTS = 40
    /** 两次重试之间的间隔（40 × 250ms ≈ 10s 自愈窗口）。 */
    const RETRY_MS = 250

    /** 默认调度：单个定时器；运行时支持 unref 时不吊住进程。 */
    const defaultSchedule = (run, ms) => {
      const token = globalThis.setTimeout?.(run, ms)
      token?.unref?.()
      return token
    }

    /** 取消在途重试。 */
    const defaultCancel = (token) => {
      if (token === undefined || token === null) return
      globalThis.clearTimeout?.(token)
    }

    /**
     * 立刻求值一次，然后按定时器续试，直到 step 报定形或预算用尽。
     * `stop()` 之后即使已排队的回调晚到也不会再求值。
     *
     * @param {{ attempts?: number, retryMs?: number, schedule?: Function, cancel?: Function }} [plan]
     * @param {() => boolean} step 返回 true 表示调用方没有要等的东西了
     * @returns {{ tries: number, stop: () => void }}
     */
    function startRetry(plan = {}, step) {
      const schedule = plan.schedule ?? defaultSchedule
      const cancel = plan.cancel ?? defaultCancel
      const attempts = plan.attempts ?? RETRY_ATTEMPTS
      const retryMs = plan.retryMs ?? RETRY_MS
      let stopped = false
      let tries = 0
      let pending

      const tick = () => {
        if (stopped) return
        if (step()) return
        if (tries >= attempts) return
        tries += 1
        pending = schedule(tick, retryMs)
      }

      tick()

      return {
        get tries() {
          return tries
        },
        stop() {
          stopped = true
          cancel(pending)
          pending = undefined
        },
      }
    }


    // ===== src/client/seat-host.js =====
    /**
     * dsh-skill-harbor — 席位安装要跨过的两种宿主形态（0.9.78 切片）。
     *
     * 宿主线在两件事上不一致，而席位两种都得活：
     * - 槽位服务把每个席位的定义暴露成 `specDynamic(name)`（多数线）或 `spec(name)`（0.3.0-rc.2
     *   实测：`specDynamic` 直接缺席，只认它的判形每次都得 `none`，面板从不注册）；
     * - `slots` / `layout` 服务可能在客户端 apply() 之后才发布，安装时抓一次的句柄会永远
     *   undefined，尽管服务随后就到。
     *
     * 两者都从这里读，席位逻辑本身保持形态无关。
     */

    /**
     * 读一个席位定义：哪一面先存在就用哪一面，两面都没有就是这条线没有该席位。
     * @param {{ specDynamic?: (name: string) => unknown, spec?: (name: string) => unknown } | undefined} slots
     * @returns {((name: string) => unknown) | null}
     */
    function specReader(slots) {
      if (slots === undefined || slots === null) return null
      const dynamic = slots.specDynamic
      if (typeof dynamic === 'function') return (name) => dynamic.call(slots, name)
      const spec = slots.spec
      if (typeof spec === 'function') return (name) => spec.call(slots, name)
      return null
    }

    /**
     * 本次调用解析一个宿主服务：显式覆盖优先，否则每次都读 context（服务可能晚到）。
     * @param {{ get?: (name: string) => unknown } | undefined} ctx
     * @param {unknown} override
     * @param {string} name
     * @returns {unknown}
     */
    function liveService(ctx, override, name) {
      if (override !== undefined) return override
      if (ctx === undefined || ctx === null || typeof ctx.get !== 'function') return undefined
      try {
        return ctx.get(name)
      } catch {
        return undefined
      }
    }


    // ===== src/client/seat.js =====
    /**
     * dsh-skill-harbor — 席位安装（0.9.60 切片）。
     *
     * 这个模块决定「面板到底能不能被看见」：宿主同时给出 `main` + `sidebar.panellist`
     * 时注册一页 + 侧栏一行；只有 footer 动作槽的老线上退回单按钮；两者都没有就什么都不注册
     * （注册进不存在的槽位 = 一条永不渲染的账本记录）。
     *
     * ⚠️ 形态**不能只判一次**：宿主线的 layout/sidebar 在 apply() 之后才声明槽位，
     * 一次判形在真宿主上恒为 `none`（bundle 跑过、`.dshh-` 样式 0 条、侧栏无行）。
     * 所以这里交给 `seat-retry.js` 的 startRetry：立即判一次，未定形才续试，
     * `footer` 是暂定形态，panellist 后到时先拆 footer 再注册整页。
     *
     * 两条宿主契约塑造了这里的写法：
     * - `layout.selectPanel(id)` 在 key 从未注册时**抛错**，所以打开路径要吞掉它并回布尔；
     * - 槽的 mount 回调可能在每次重新显示时再跑，所以 `enabled` 在回调内部读（gatedMount）：
     *   席位隐藏期间关掉开关，回来时挂的就是空。
     *
     * ⚠️ **`sidebar.panellist` 是行图标的 list，不是行内容**（VERIFIED@0.2.3-alpha.2 /
     * 0.3.0-rc.2 真机）：宿主 `ui-sidebar/src/client/PanelIcon.tsx` 用
     * `renderSlot('sidebar.panellist', { size: wide ? 16 : 18, active }, { only: id })`
     * 把这条 list 的注册项画进 `span.panelGlyph`（aria-hidden，16/18px）；行标题来自
     * layout 的面板元数据，与这条 list 无关。0.9.78 及更早把**整块面板**注册进这条 list，
     * 真机上侧栏行被撑成一堆面板内容（行实测 258×541，而正常行 32px）。
     * 所以：`render` 只进 `main` 席位，行只拿 `renderRow`（一个图标）。
     *
     * ⚠️ 本模块**不** import `react`（宿主共享模块表里的那个）：react 只在
     * `src/client/react.js` 取一次，且 `node --test` 解析不到裸模块名。
     * React 包裹壳因此是工厂 `createSeatShell(React)`：传真 React 得真组件，
     * 传桩 React 得可在 Node 里断言 ref/清理行为的同一份组件代码。
     */

    const MAIN_SEAT = 'main'
    const ROW_SEAT = 'sidebar.panellist'
    const FOOTER_SEAT = 'sidebar.footer.action'

    const PANEL_ID = 'dsh-skill-harbor'
    const ROW_DEFAULT_ORDER = 7

    /** 侧栏行文字：语言切换后由宿主重渲染，所以给函数而不是常量。 */
    function rowLabel() {
      const dict = LOCALES[detectLang()] ?? LOCALES.zh
      return dict.panelTitle
    }

    /**
     * 这条宿主线上有哪种形态：整页、仅 footer 按钮、还是什么都不是。
     * @param {{ specDynamic?: (name: string) => unknown } | undefined} slots
     * @returns {'page' | 'footer' | 'none'}
     */
    function seatKindOf(slots) {
      // 形态由 seat-host.js 归一：specDynamic 与 spec 两种线都认（0.3.0-rc.2 只有 spec）
      const spec = specReader(slots)
      if (spec === null) return 'none'
      const hasMain = spec(MAIN_SEAT) !== undefined
      const hasRow = spec(ROW_SEAT) !== undefined
      if (hasMain && hasRow) return 'page'
      if (spec(FOOTER_SEAT) !== undefined) return 'footer'
      return 'none'
    }

    /**
     * 调 `layout.selectPanel`，把宿主的抛错吸收成 false。
     * @returns {boolean} 宿主受理了这次切换
     */
    function selectPanel(layout, id) {
      if (layout === undefined || layout === null || typeof layout.selectPanel !== 'function') return false
      try {
        layout.selectPanel(id)
        return true
      } catch {
        return false
      }
    }

    /**
     * React 包裹壳工厂。
     *
     * 宿主槽的 render 必须返回 ReactNode，裸 DOM 不能当返回值 —— 所以套一层极薄组件，
     * React 管生命周期，面板裸 DOM 塞进 ref 容器。
     * ⚠️ ref 必须真的挂到返回元素上：漏了 host.current 恒为 null，effect 第一行就
     * return，槽位注册成功但内容永远空白。
     *
     * @param {object} React 宿主共享模块表里的 React（测试可传桩）
     * @param {{ createPanel?: Function, panelOptions?: object }} [options]
     */
    function createSeatShell(React, options = {}) {
      const makePanel = options.createPanel ?? createPanel
      const className = options.className ?? 'dshh-mount dshh-seat-mount'

      function HarborSeat() {
        const host = React.useRef(null)

        React.useEffect(() => {
          const node = host.current
          if (node === null || node === undefined) {
            report('seat:no-node', { error: 'useRef 未挂到返回元素上' })
            return undefined
          }
          let panel = null
          let stopped = false
          const mount = () => {
            if (stopped) return
            try {
              panel = makePanel({ lang: detectLang(), ...(options.panelOptions ?? {}) })
              node.append(panel.node)
              report('seat:mounted', { extra: { children: node.childElementCount ?? 1 } })
            } catch (error) {
              panel = null
              report('seat:error', { error: String(error?.stack ?? error?.message ?? error).slice(0, 400) })
            }
          }
          mount()
          // 宿主切换语言会更新 <html lang>：拆掉旧面板、按新字典重建（状态随 panel 重置）。
          const off = subscribeLangChange(() => {
            const old = panel
            panel = null
            try { old?.destroy() } catch { /* ignore */ }
            try { node.replaceChildren() } catch { /* ignore */ }
            mount()
          })
          return () => {
            stopped = true
            off()
            try { panel?.destroy() } catch { /* ignore */ }
            try { node.replaceChildren() } catch { /* ignore */ }
          }
        }, [])

        return React.createElement('div', { className, ref: host })
      }

      return HarborSeat
    }

    /**
     * 把面板注册到这条宿主线提供的那一种席位上。
     *
     * @param {{ get?: (name: string) => unknown } | undefined} ctx
     * @param {{
     *   slots?: object, layout?: object, id?: string, order?: number,
     *   render?: () => unknown, renderRow?: (props: object) => unknown,
     *   enabled?: () => boolean,
     *   label?: () => string
     * }} [options]
     * @returns {{
     *   kind: 'page' | 'footer' | 'none',
     *   open: () => boolean,
     *   close: () => void,
     *   dispose: () => void
     * }}
     */
    function installSeat(ctx, options = {}) {
      const id = options.id ?? PANEL_ID
      const order = options.order ?? ROW_DEFAULT_ORDER
      // 每次判形/开合都重读：slots/layout 可能在 apply() 之后才发布
      const slotsOf = () => liveService(ctx, options.slots, 'slots')
      const layoutOf = () => liveService(ctx, options.layout, 'layout')
      const label = options.label ?? rowLabel
      const enabled = options.enabled ?? (() => true)
      const render = options.render ?? (() => null)
      // 行图标：宿主把 `{ size, active }` 作为 props 交给注册函数，必须原样透传
      const renderRow = options.renderRow ?? (() => null)

      let kind = 'none'
      let teardown = null

      const clearMounts = () => {
        const off = teardown
        teardown = null
        if (typeof off !== 'function') return
        try {
          off()
        } catch {
          // 一个坏 disposer 不能拖住其余席位的注销
        }
      }

      const mountInto = (slots, seat, meta, local, component) => {
        const inject = slots?.inject
        const register = slots?.register
        if (typeof inject !== 'function' || typeof register !== 'function') return
        const off = inject.call(slots, seat, () => {
          // gatedMount：席位重新显示时开关可能已经关了，此时什么都不挂
          if (!enabled()) return undefined
          // props 透传：行图标槽的 `{ size, active }` 丢了就画不出图标，只能往行里塞内容
          return register.call(slots, meta, (props) => component(props))
        })
        if (typeof off === 'function') local.push(off)
      }

      const mount = (slots, next, local) => {
        if (next === 'page') {
          mountInto(slots, MAIN_SEAT, { name: MAIN_SEAT, key: id, locale: PANEL_ID }, local, render)
          mountInto(slots, ROW_SEAT, { name: ROW_SEAT, id, order, label, locale: PANEL_ID }, local, renderRow)
          return
        }
        mountInto(slots, FOOTER_SEAT, { name: FOOTER_SEAT, id, order, label, locale: PANEL_ID }, local, render)
      }

      /** 重读一次形态；返回 true 表示已经没有要等的了。 */
      const applyShape = () => {
        const slots = slotsOf()
        const next = seatKindOf(slots)
        if (next !== kind) {
          clearMounts()
          kind = next
          if (next === 'page' || next === 'footer') {
            const local = []
            mount(slots, next, local)
            teardown = () => {
              while (local.length > 0) {
                const off = local.pop()
                try {
                  off?.()
                } catch {
                  // 一个坏 disposer 不能拖住其余的注销
                }
              }
            }
          }
        }
        // page 是终态（主页面 + 侧栏行都已注册）；footer/none 继续按预算复查
        return kind === 'page'
      }

      const retry = startRetry(
        { attempts: options.attempts, retryMs: options.retryMs, schedule: options.schedule, cancel: options.cancel },
        applyShape,
      )

      return {
        get kind() {
          return kind
        },
        open() {
          if (kind !== 'page') return false
          return selectPanel(layoutOf(), id)
        },
        close() {
          selectPanel(layoutOf(), null)
        },
        dispose() {
          retry.stop()
          clearMounts()
        },
      }
    }


    // ===== src/client.js =====
    /**
     * dsh-skill-harbor — client half.
     *
     * 注册 id **必须**等于 npm 包名，否则 DSH 静默忽略整个客户端半。
     * 注册必须发生在 apply 期顶层，关在任何 inject 回调里 = 失活。
     *
     * 本文件是 ESM 源：测试可以直接 import，宿主**不能**直接跑。
     * 宿主把一批插件的源码拼进同一个 classic `<script>`，顶层 import/export 会
     * 直接 SyntaxError。因此发布产物由 `scripts/build-client.mjs` 把本文件及其
     * 相对依赖拓扑内联进一个 IIFE，产出 `lib/client.js`。改这里之后必须
     * `npm run build`，别改 lib/。
     */

    const id = 'dsh-skill-harbor'

    /** 席位用的 React 包裹壳：React 只在 react.js 取一次（共享模块表的静态项）。 */
    const HarborSeat = createSeatShell(React)

    const inject = ['slots']

    /**
     * 把面板挂到插件详情页的配置区 + 设置侧栏独立节。
     *
     * `plugins.bundle.config` 是 keyed 槽，key = **包名**：
     * `PluginManagerPage.tsx` 用 `pkg.name` 派发，写别的 key 永远不渲染。
     * 该区只在宿主 `configForms.describe()` 认到这个 entry 时出现 —— 前提是
     * host 半导出了 schemastery `Config`（见 src/index.js）。
     *
     * 设置侧栏独立节（R2，照 dsh-browser-cdp）：`settings.section`（内容）+
     * `settings.section.icon`（导航图标）**成对**注册；id 用包名，order=240
     * （browser-cdp 用 210，错开避免冲突）。
     */
    function apply(ctx) {
      const slots = ctx?.slots ?? ctx?.get?.('slots')
      if (slots === undefined || slots === null) {
        console.warn('[dsh-skill-harbor] client apply: slots unavailable; config slot will NOT register')
        report('apply:no-slots', { hasSlots: false, inject: ctx?.fiber?.inject })
        return
      }
      const disposers = []
      try {
        report('apply:registering', { hasSlots: true, inject: ctx?.fiber?.inject })
        // `slots.inject(name, fn)` = 等 owner 出现才执行 fn。
        // 关键诊断：上报必须放在**回调内部**，否则无法区分「apply 跑过」与
        // 「register 回调真的执行了」——上一版就是栽在这里（回调可能永不执行）。
        const dispose = slots.inject('plugins.bundle.config', () => {
          report('inject-callback:fired', { hasSlots: true })
          try {
            const reg = slots.register(
              { name: 'plugins.bundle.config', key: id },
              () => React.createElement(HarborPanel),
            )
            // 决定性回读：宿主 `keysOf('plugins.bundle.config')` 用的就是
            // `slots.entries(name)`。若这里读得到 key，账本必然认；读不到说明
            // 注册进了别的注册表（或 key 被吞），设置卡永远不会渲染。
            let entries = null
            try {
              const list = slots.entries('plugins.bundle.config')
              entries = Array.isArray(list)
                ? list.map(e => ({
                    key: e?.options?.key ?? null,
                    name: e?.options?.name ?? null,
                    id: e?.options?.id ?? null,
                  }))
                : String(list)
            } catch (error) {
              entries = 'entries-threw: ' + String(error?.message ?? error)
            }
            report('register:done', { hasSlots: true, extra: { key: id, entries } })
            return reg
          } catch (error) {
            report('register:threw', { hasSlots: true, error: String(error?.message ?? error) })
            throw error
          }
        })
        disposers.push(dispose)
        report('apply:injected', { hasSlots: true })

        // ---- R2：设置侧栏独立节（两槽成对，上报必须在回调内 —— F4）----
        const sectionLabel = () => (LOCALES[detectLang()] ?? LOCALES.zh).panelTitle
        try {
          const disposeSection = slots.inject('settings.section', () => {
            const reg = slots.register(
              {
                name: 'settings.section',
                id,
                order: 240,
                label: sectionLabel,
                inject: () => ({}),
              },
              () => React.createElement(HarborSettingsSection),
            )
            report('settings-section:registered', { hasSlots: true, extra: { id, order: 240 } })
            return reg
          }, 'dsh-skill-harbor: own settings section')
          if (typeof disposeSection === 'function') disposers.push(disposeSection)

          const disposeIcon = slots.inject('settings.section.icon', () => {
            const reg = slots.register(
              { name: 'settings.section.icon', id, order: 240, inject: () => ({}) },
              HarborSettingsIcon,
            )
            report('settings-section-icon:registered', { hasSlots: true, extra: { id } })
            return reg
          }, 'dsh-skill-harbor: settings section icon')
          if (typeof disposeIcon === 'function') disposers.push(disposeIcon)
          report('settings-section:injected', { hasSlots: true })
        } catch (error) {
          // 设置节注册失败不能拖垂插件详情页配置区（主面已注册完）
          report('settings-section:register-failed', { hasSlots: true, error: String(error?.message ?? error) })
        }

        // ---- 0.9.60：侧栏席位（入口首次可见）----
        // 宿主同时给 `main` + `sidebar.panellist` 才注册整页 + 侧栏行；只有 footer 的老线
        // 退成单按钮；都没有就什么都不注册（注册进不存在的槽 = 永不渲染的账本记录）。
        // ⚠️ `sidebar.panellist` 是**行图标**的 list（16/18px，宿主 PanelIcon.tsx）：
        // 面板本体只进 `main`，行里只放 `HarborRowIcon`——否则整块面板被塞进侧栏那一行。
        try {
          const seat = installSeat(ctx, {
            render: () => React.createElement(HarborSeat),
            renderRow: (props) => React.createElement(HarborRowIcon, props),
          })
          disposers.push(() => seat.dispose())
          report('seat:installed', { hasSlots: true, extra: { kind: seat.kind } })
        } catch (error) {
          // 席位装不上不能拖累已经注册好的配置区
          report('seat:failed', { hasSlots: true, error: String(error?.message ?? error) })
        }

        return () => {
          for (const disposeOne of disposers) {
            try {
              disposeOne()
            } catch {
              /* ignore */
            }
          }
        }
      } catch (error) {
        console.error('[dsh-skill-harbor] client apply: slot registration failed', error)
        report('apply:register-failed', { hasSlots: true, error: String(error?.message ?? error) })
      }
    }

    function factory(_require) {
      return {
        id,
        inject,
        apply,
        locales: LOCALES,
        localeIds: LOCALE_IDS,
        /** 对外 helper：宿主之外（回归测试 / 手工嵌入）仍可直接拿裸面板。 */
        createPanel,
      }
    }



    exports.apply = apply
    exports.createPanel = createPanel
    exports.factory = factory
    exports.id = id
    exports.inject = inject
    return module.exports
  }
})(), })
