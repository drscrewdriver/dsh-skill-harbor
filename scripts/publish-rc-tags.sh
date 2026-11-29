#!/usr/bin/env bash
# 把仓库里已有的 rc tag 逐个发布到 npm。
#
# 关键约束（上一轮踩过的坑，全部写进注释防止重犯）：
# 1. 这些 tag 的 package.json 版本号是**正式版号**（rc tag 是事后补打的），
#    直接 publish 会撞车 → 必须在临时工作树里改写版本号。
# 2. **改写必须在 worktree 目录内执行**。上一版脚本把 `node -e` 写在 cd 之前，
#    结果改的是主仓库的 package.json，发布出去仍是正式版号 → 全部撞车，
#    还把主仓库污染成 rc 版本。现在每一步都显式 `cd "$wt"`。
# 3. 用 `git worktree` 而不是 checkout：不动主工作区。
# 4. 每个版本发布前查 npm 是否已存在，已存在就跳过（幂等）。
# 5. rc 走 `next`，不碰 latest。
# 6. 结束前校验主仓库未被改动，被改动就失败退出（防止再次静默污染）。
set -uo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
PKG="dsh-skill-harbor"
REGISTRY="https://registry.npmjs.org"
WORKROOT="$(mktemp -d)"

cleanup() {
  git -C "$REPO" worktree prune >/dev/null 2>&1 || true
  rm -rf "$WORKROOT"
}
trap cleanup EXIT

published=0
skipped=0
failed=0

npm_has() {
  local ver="$1"
  local code
  code=$(curl -s -o /dev/null -w "%{http_code}" "${REGISTRY}/${PKG}/${ver}")
  [ "$code" = "200" ]
}

main_version_before=$(node -p "require('$REPO/package.json').version")

for tag in $(git -C "$REPO" tag --list 'v*-rc.*' | sed 's/^v//' | sort -V); do
  full="v${tag}"

  if npm_has "$tag"; then
    echo "  = ${tag}   已在 npm，跳过"
    skipped=$((skipped + 1))
    continue
  fi

  wt="${WORKROOT}/${tag}"
  if ! git -C "$REPO" worktree add --detach "$wt" "$full" >/dev/null 2>&1; then
    echo "  ! ${tag}   worktree 创建失败"
    failed=$((failed + 1))
    continue
  fi

  # 全部操作在 worktree 内进行 —— 这一步是上一版的事故点
  (
    cd "$wt" || exit 1

    node -e '
      const fs = require("node:fs")
      const ver = process.argv[1]
      for (const p of ["package.json", "dsh.plugin.json"]) {
        const j = JSON.parse(fs.readFileSync(p, "utf8"))
        j.version = ver
        fs.writeFileSync(p, JSON.stringify(j, null, 2) + "\n")
      }
    ' "$tag" || exit 1

    # 改写后必须重建 lib（manifest 与 package 版本要一致）
    npm run build >/dev/null 2>&1 || exit 2

    # 自检：确认要发的确实是这个 rc 版本
    actual=$(node -p "require('./package.json').version")
    if [ "$actual" != "$tag" ]; then
      echo "     版本自检失败：期望 $tag，实际 $actual" >&2
      exit 3
    fi

    npm publish --registry="$REGISTRY" --tag next >"/tmp/pub-${tag}.log" 2>&1 || exit 4
  )
  rc=$?

  case $rc in
    0)
      echo "  + ${tag}   已发布（next）"
      published=$((published + 1))
      ;;
    4)
      echo "  ! ${tag}   发布失败"
      grep -E "npm error" "/tmp/pub-${tag}.log" 2>/dev/null | head -2 | sed 's/^/     /'
      failed=$((failed + 1))
      ;;
    *)
      echo "  ! ${tag}   构建/自检失败（code=$rc）"
      failed=$((failed + 1))
      ;;
  esac

  git -C "$REPO" worktree remove --force "$wt" >/dev/null 2>&1
done

# 防再次污染主仓库
main_version_after=$(node -p "require('$REPO/package.json').version")
if [ "$main_version_before" != "$main_version_after" ]; then
  echo
  echo "!! 主仓库版本被改动：$main_version_before -> $main_version_after" >&2
  exit 1
fi

echo
echo "published=${published} skipped=${skipped} failed=${failed}（主仓库版本 ${main_version_after} 未变）"
