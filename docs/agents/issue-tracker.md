# 需求跟踪

需求和工作项统一记录在 `Coshining/call-of-doody` 的 GitHub Issues，用 GitHub CLI（`gh`）操作。PR 用于评审实现，不是需求入口。

以下 PowerShell 命令按需执行。先查重，票号只用创建或查询返回的真实编号。

```powershell
$repo = 'Coshining/call-of-doody'
$issues = "repos/$repo/issues"
gh issue list -R $repo --state all --search $keyword
gh issue create -R $repo --title $title --body $body
gh issue view $number -R $repo --comments
gh issue comment $number -R $repo --body $result
gh issue close $number -R $repo --reason completed
```

## Wayfinding operations

1. **建地图和子票。** 创建地图时加 `--label wayfinder:map`，正文包含 Destination、Notes、Decisions so far、Not yet specified、Out of scope。按计划顺序创建子票，各选一个标签：`wayfinder:research`、`wayfinder:prototype`、`wayfinder:grilling` 或 `wayfinder:task`。逐张将子票 `$child` 挂到父票 `$map`，建立原生父子关系。路径用票号，请求体用 REST 数字 ID。

   ```powershell
   $childId = gh api "$issues/$child" --jq '.id'
   gh api -X POST "$issues/$map/sub_issues" -F "sub_issue_id=$childId"
   ```

2. **全部子票建好后再连阻塞边。** 若 `$child` 必须等 `$blocker` 完成，在被阻塞票上添加原生依赖。正文引用不能代替依赖。

   ```powershell
   $blockerId = gh api "$issues/$blocker" --jq '.id'
   gh api -X POST "$issues/$child/dependencies/blocked_by" -F "issue_id=$blockerId"
   ```

3. **查询 frontier。** 按地图的子票顺序列出仍为 `open`、无人认领且所有阻塞票均已关闭（或无阻塞票）的子票。`blocked_by` 只统计未关闭的阻塞票。

   ```powershell
   gh api "$issues/$map/sub_issues?per_page=100" --paginate --jq '.[] | select(.assignees == [] and .issue_dependencies_summary.blocked_by == 0) | [.state, .number, .title] | @tsv' |
     Select-String '^open\t'
   ```

4. **先认领再开工。** 取首张可做的票为 `$number`，执行 `gh issue edit $number -R $repo --add-assignee '@me'`，确认已分配给自己再开始。若已被他人认领，重新查询。
5. **先评论、再关闭、最后更新地图。** 用上面的评论和关闭命令记录结论并关票。用 `gh issue view $map -R $repo --json body --jq '.body'` 读取最新正文，在 Decisions so far 追加子票标题链接和一句话结论，保留其余内容，用 `gh issue edit $map -R $repo --body $updatedBody` 写回。
