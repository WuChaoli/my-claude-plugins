---
type: command
---

# memory-archive

归档当前维护的 `.tmp`、`.sessiontmp` 和 `.tmp.index` 文件。

## 功能

归档操作会执行以下步骤：

1. 检查 `.claude/auto-memory/.tmp` 文件
   - 如果存在，归档到 `.claude/archived/memory-<timestamp>.md`
   - 删除原文件

2. 检查 `.claude/auto-memory/.sessiontmp` 文件
   - 如果存在，归档到 `.claude/archived/session-<timestamp>.jsonl`
   - 删除原文件

3. 检查 `.claude/auto-memory/.tmp.index` 文件
   - 如果存在，归档到 `.claude/archived/index-<timestamp>.json`
   - 删除原文件

4. 显示归档结果

## 使用方法

直接在 Claude Code 中执行：

```
/memory-archive
```

## 示例

```
User: /memory-archive

Claude: 归档操作完成！
已归档 3 个文件：
  - /path/to/.claude/archived/memory-1705000000000.md
  - /path/to/.claude/archived/session-1705000000000.jsonl
  - /path/to/.claude/archived/index-1705000000000.json
```

## 注意事项

- 归档操作会清空原始文件
- 归档文件使用时间戳命名，避免冲突
- 归档操作会自动创建归档目录
- 如果文件不存在，会跳过并提示

## 相关文件

- `.claude/auto-memory/.tmp` - 压缩后的上下文
- `.claude/auto-memory/.sessiontmp` - session 备份
- `.claude/auto-memory/.tmp.index` - 压缩索引
- `.claude/archived/` - 归档目录
