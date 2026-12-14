# @bdd-source: src/collect/disable-link.js
# @bdd-anchor: DISABLED_SUFFIX
# @bdd-anchor: stateFile
# @bdd-anchor: readDisabled
# @bdd-anchor: isLinkPath
# @bdd-anchor: removeLink
# @bdd-anchor: disableEntry
# @bdd-hash: 6c1288eafed2

Feature: collect/disable-link
  作为本仓维护者
  我需要 src/collect/disable-link.js 的对外行为被规格化描述
  以便版本切片发布时复核该文件的外部契约是否被无意破坏

  Scenario: 【现状】collect/disable-link 的导出面与锚点一致
    Given 源码文件 "src/collect/disable-link.js" 存在于当前工作树
    And 其导出面包含 `DISABLED_SUFFIX`、`stateFile`、`readDisabled`、`isLinkPath`、`removeLink`、`disableEntry`
    When 运行本仓门禁测试（含 bdd-anchors 核对）
    Then 镜像 bdd/collect/disable-link.feature 的锚点与源码导出一一对应

  Scenario: 【现状】collect/disable-link 的外部契约未被无意破坏
    Given 镜像指纹对应源码内容（STAR_VERSION 字面量归一化后计算）
    When 该文件所属版本切片发布
    Then 镜像随同一 commit 进入发布物，且 bdd-anchors 门禁保持全绿
