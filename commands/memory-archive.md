---
description: Archive current memory files (.tmp, .sessiontmp, .tmp.index)
argument-hint: Optional archive directory path
allowed-tools: Bash, Read, Write, Glob
---

# memory-archive

Archive and clear currently maintained `.tmp`, `.sessiontmp`, and `.tmp.index` files.

## Functionality

The archive operation performs the following steps:

1. Check `.claude/auto-memory/.tmp` file
   - If exists, archive to `.claude/archived/memory-<timestamp>.md`
   - Delete the original file

2. Check `.claude/auto-memory/.sessiontmp` file
   - If exists, archive to `.claude/archived/session-<timestamp>.jsonl`
   - Delete the original file

3. Check `.claude/auto-memory/.tmp.index` file
   - If exists, archive to `.claude/archived/index-<timestamp>.json`
   - Delete the original file

4. Display archive results

## Usage

Execute directly in Claude Code:

```
/memory-archive
```

## Example

```
User: /memory-archive

Claude: Archive operation completed!
Archived 3 files:
  - /path/to/.claude/archived/memory-1705000000000.md
  - /path/to/.claude/archived/session-1705000000000.jsonl
  - /path/to/.claude/archived/index-1705000000000.json
```

## Notes

- Archive operation clears the original files
- Archived files are named with timestamps to avoid conflicts
- Archive directory is automatically created
- Files that don't exist are skipped with a notification

## Related Files

- `.claude/auto-memory/.tmp` - Compressed context
- `.claude/auto-memory/.sessiontmp` - Session backup
- `.claude/auto-memory/.tmp.index` - Compression index
- `.claude/archived/` - Archive directory
