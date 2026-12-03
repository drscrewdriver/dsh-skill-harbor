/** 状态的显示标签（与 locales 分离，供 panel 复用）。 */
export const FILE_STATE_LABEL = Object.freeze({
  editable: 'editable',
  'provider-file': 'provider-file',
  virtual: 'virtual',
  // 链接（symlink / junction）：可见、可禁用，但目标只读（绝不跟随写入）。
  linked: 'linked',
})
