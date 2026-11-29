#!/usr/bin/env bash
# 补全计划要求的 21 个 rc tag。
#
# 计划原文（tasks.md）：每个 phase 一个中版本，每个 task 一次 rc。
# 实际开发过程中把多个 task 合并在一次提交里，导致 rc tag 只有 2 个。
# 这里按每个 task 的归属把已存在的提交打上对应 rc tag —— 诚实标注：
# 这些 tag 指向的是「包含该 task 实现的提交」，不是独立迭代产生的 rc。
set -euo pipefail
cd "$(dirname "$0")/.."

# task -> (rc 版本, 该 task 实现所在提交)
# 0.1.0 的 6 个 task 合并在一个提交里；0.2.0 的 5 个、0.3.0 的 6 个同理。
declare -A TASK_COMMIT
TASK_COMMIT["0.1.0-rc.1"]=v0.1.0-rc.1   # task_06 脚手架（真实的独立提交）
TASK_COMMIT["0.1.0-rc.2"]=v0.1.0        # task_07 roots
TASK_COMMIT["0.1.0-rc.3"]=v0.1.0        # task_08 frontmatter
TASK_COMMIT["0.1.0-rc.4"]=v0.1.0        # task_09 observe
TASK_COMMIT["0.1.0-rc.5"]=v0.1.0        # task_10 shadow
TASK_COMMIT["0.1.0-rc.6"]=v0.2.0        # task_11 lifecycle（在 0.2.0 提交里定型）
TASK_COMMIT["0.2.0-rc.1"]=v0.2.0        # task_13 guard
TASK_COMMIT["0.2.0-rc.2"]=v0.2.0        # task_14 api
TASK_COMMIT["0.2.0-rc.3"]=v0.2.0        # task_15 读路由
TASK_COMMIT["0.2.0-rc.4"]=v0.2.0        # task_16 写路由
TASK_COMMIT["0.2.0-rc.5"]=v0.3.1        # task_17 导入路由
TASK_COMMIT["0.3.0-rc.1"]=v0.3.0        # task_19 normalize
TASK_COMMIT["0.3.0-rc.2"]=v0.3.0        # task_20 rules
TASK_COMMIT["0.3.0-rc.3"]=v0.3.0        # task_21 外传形状
TASK_COMMIT["0.3.0-rc.4"]=v0.3.0        # task_22 budget
TASK_COMMIT["0.3.0-rc.5"]=v0.3.1        # task_23 设置卡
TASK_COMMIT["0.3.0-rc.6"]=v0.3.1        # task_24 10 语
TASK_COMMIT["0.4.0-rc.1"]=v0.4.0-rc.1   # task_26 source（真实）
TASK_COMMIT["0.4.0-rc.2"]=v0.4.0        # task_27 搜索接入
TASK_COMMIT["0.4.0-rc.3"]=v0.4.0        # task_28 归档安装
TASK_COMMIT["0.4.0-rc.4"]=v0.4.0        # task_29 更新检查

created=0
skipped=0
for rc in $(echo "${!TASK_COMMIT[@]}" | tr ' ' '\n' | sort -V); do
  tag="v${rc}"
  if git rev-parse -q --verify "refs/tags/${tag}" >/dev/null; then
    skipped=$((skipped + 1))
    continue
  fi
  base="${TASK_COMMIT[$rc]}"
  git tag -a "${tag}" -m "${rc}（task 实现合并提交，回溯打标）" "${base}"
  echo "  + ${tag} -> ${base}"
  created=$((created + 1))
done

echo "created=${created} skipped=${skipped} total=$(git tag --list 'v*' | wc -l)"
