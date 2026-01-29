# Claude Memory Plugin - 配置指南

## 配置到 Claude Code 的步骤

### 方法 1：通过 .claude.json 配置（推荐）

#### 1. 找到 Claude Code 配置文件

Claude Code 的配置文件通常位于：
- **macOS/Linux**: `~/.claude.json`
- **Windows**: `%USERPROFILE%\.claude.json`

检查配置文件是否存在：
```bash
# macOS/Linux
ls -la ~/.claude.json

# 或查看路径
echo ~/.claude.json
```

#### 2. 编辑 .claude.json

打开配置文件并添加插件配置：

```json
{
  "plugins": [
    {
      "path": "/Users/你的用户名/codespace/claude-memory",
      "enabled": true
    }
  ],
  "permissions": {
    "allowed": [
      "Bash",
      "Read",
      "Write",
      "Glob"
    ]
  }
}
```

**重要**：
- 将 `/Users/你的用户名/codespace/claude-memory` 替换为实际的插件路径
- 可以使用绝对路径或相对路径（相对于配置文件所在的项目）

#### 3. 验证配置

```bash
# 检查配置文件
cat ~/.claude.json

# 验证 JSON 格式
cat ~/.claude.json | jq .
```

---

### 方法 2：通过项目级配置

在项目根目录创建 `.claude.json`：

```bash
# 在你的项目根目录
cd /path/to/your/project

# 创建项目级配置
cat > .claude.json << 'EOF'
{
  "plugins": [
    {
      "path": "../claude-memory",
      "enabled": true
    }
  ],
  "permissions": {
    "allowed": [
      "Bash",
      "Read",
      "Write",
      "Glob"
    ]
  }
}
EOF
```

---

### 方法 3：全局安装（需要 Claude Code 支持）

如果 Claude Code 支持全局插件目录：

```bash
# 创建全局插件目录
mkdir -p ~/.claude/plugins

# 复制插件到全局目录
cp -r /path/to/claude-memory ~/.claude/plugins/

# 或者创建符号链接
ln -s /path/to/claude-memory ~/.claude/plugins/claude-memory
```

---

## 配置示例

### 完整的 .claude.json 示例

```json
{
  "plugins": [
    {
      "path": "/Users/wuchaoli/codespace/claude-memory",
      "enabled": true,
      "config": {
        "memory": {
          "threshold": {
            "type": "percentage",
            "value": 60
          },
          "compression": {
            "strategy": "pre-compression",
            "firstStage": {
              "keepRatio": 0.5,
              "strategy": "selective"
            },
            "secondStage": {
              "keepRatio": 0.35,
              "strategy": "comprehensive"
            },
            "secondStageThreshold": 0.4
          }
        }
      }
    }
  }
]
```

---

## 验证配置是否成功

### 1. 检查 Claude Code 是否识别插件

重启 Claude Code 后，在终端查看输出：

```
[INFO] Loading plugin: claude-memory
[INFO] Plugin loaded: claude-memory v1.0.0
[INFO] Hooks registered: SessionStart, SessionEnd, PreCompact
[INFO] Commands registered: memory-archive
```

### 2. 测试 Hook 执行

启动一个新的 Claude Code session，查看 stderr 输出：

```
[ClaudeMemory][LoadSession] [INFO] Project root: /path/to/project
[ClaudeMemory][LoadSession] [SUCCESS] Load-session hook completed
```

### 3. 测试命令

在 Claude Code 中输入：
```
/memory-archive
```

应该看到归档操作的输出。

---

## 常见问题

### Q1: 配置后插件没有加载？

**检查清单**：
1. 确认路径正确
2. 确认 plugin.json 文件存在
3. 确认编译输出存在（dist/ 目录）
4. 检查 Claude Code 日志输出

**调试方法**：
```bash
# 检查插件路径
ls -la /path/to/claude-memory

# 检查必需文件
ls -la /path/to/claude-memory/plugin.json
ls -la /path/to/claude-memory/hooks/hooks.json
ls -la /path/to/claude-memory/dist/
```

### Q2: Hooks 没有触发？

**检查清单**：
1. 确认 hooks.json 格式正确
2. 确认 Shell 脚本有执行权限
3. 确认编译后的脚本存在

**调试方法**：
```bash
# 手动运行 hook 脚本
export CLAUDE_PLUGIN_ROOT=/path/to/claude-memory
export CLAUDE_PROJECT_ROOT=/path/to/project
bash /path/to/claude-memory/scripts/load-session.sh
```

### Q3: 权限错误？

**解决方法**：
1. 在 .claude.json 中配置权限
2. 确认插件有文件读写权限

```json
{
  "permissions": {
    "allowed": [
      "Bash(*)",
      "Read",
      "Write",
      "Glob"
    ]
  }
}
```

### Q4: 如何查看插件日志？

Hook 脚本的日志输出到 stderr，可以通过以下方式查看：

```bash
# 方法 1: 直接运行时查看
bash /path/to/plugin/scripts/load-session.sh 2>&1

# 方法 2: 在 Claude Code 中查看 stderr
# Claude Code 通常会显示 stderr 输出
```

---

## 配置后的工作流程

### Session 启动时

```
[用户启动 Claude Code]
    ↓
[Claude Code 加载插件]
    ↓
[注册 Hooks]
    ↓
[SessionStart Hook 触发]
    ├─ 加载 .sessiontmp 或 .tmp
    └─ 输出到上下文
    ↓
[用户可以开始对话]
```

### 上下文压缩时

```
[上下文接近限制]
    ↓
[PreCompact Hook 触发]
    ├─ 读取完整上下文
    ├─ 第一阶段压缩
    ├─ 第二阶段压缩（如果需要）
    ├─ 保存到 .tmp
    └─ 更新 .tmp.index
    ↓
[上下文继续使用]
```

### Session 结束时

```
[用户关闭 Claude Code]
    ↓
[SessionEnd Hook 触发]
    └─ 保存当前 session 到 .sessiontmp
    ↓
[Session 结束]
```

---

## 环境变量

插件使用以下环境变量：

| 变量名 | 说明 | 示例 |
|---------|------|------|
| `CLAUDE_PLUGIN_ROOT` | 插件根目录 | `/path/to/claude-memory` |
| `CLAUDE_PROJECT_ROOT` | 项目根目录 | `/path/to/project` |
| `CLAUDE_TRANSCRIPT_PATH` | transcript 文件路径 | `/path/to/transcript.jsonl` |

---

## 卸载插件

### 1. 移除配置

编辑 `~/.claude.json`，删除插件条目：

```json
{
  "plugins": []
}
```

### 2. 清理文件（可选）

```bash
# 删除归档文件
rm -rf .claude/archived/

# 删除自动内存文件
rm -rf .claude/auto-memory/

# 删除 .sessiontmp
rm -f .claude/auto-memory/.sessiontmp
```

---

## 快速配置脚本

创建一个快速配置脚本：

```bash
#!/bin/bash
# setup-claude-memory.sh

PLUGIN_PATH="/Users/wuchaoli/codespace/claude-memory"
CONFIG_FILE="$HOME/.claude.json"

echo "=== 配置 Claude Memory Plugin ==="
echo ""
echo "插件路径: $PLUGIN_PATH"
echo "配置文件: $CONFIG_FILE"
echo ""

# 检查插件是否存在
if [ ! -d "$PLUGIN_PATH" ]; then
    echo "❌ 插件路径不存在: $PLUGIN_PATH"
    exit 1
fi

# 检查 plugin.json
if [ ! -f "$PLUGIN_PATH/plugin.json" ]; then
    echo "❌ plugin.json 不存在"
    exit 1
fi

echo "✅ 插件文件验证通过"
echo ""

# 创建或更新配置
if [ -f "$CONFIG_FILE" ]; then
    echo "更新现有配置..."
    # 使用 jq 更新配置（如果安装了 jq）
    if command -v jq &> /dev/null; then
        jq --arg path "$PLUGIN_PATH" '
            if .plugins then
                .plugins += [{path: $path, enabled: true}] |
                .plugins |= unique_by(.path)
            else
                .plugins = [{path: $path, enabled: true}]
            end
        ' "$CONFIG_FILE" > "$CONFIG_FILE.tmp"
        mv "$CONFIG_FILE.tmp" "$CONFIG_FILE"
    else
        echo "⚠️  jq 未安装，请手动编辑 $CONFIG_FILE"
    fi
else
    echo "创建新配置..."
    cat > "$CONFIG_FILE" << EOF
{
  "plugins": [
    {
      "path": "$PLUGIN_PATH",
      "enabled": true
    }
  ],
  "permissions": {
    "allowed": [
      "Bash",
      "Read",
      "Write",
      "Glob"
    ]
  }
}
EOF
fi

echo ""
echo "✅ 配置完成！"
echo ""
echo "请重启 Claude Code 以加载插件"
```

使用方法：
```bash
chmod +x setup-claude-memory.sh
./setup-claude-memory.sh
```

---

## 总结

1. **找到配置文件**: `~/.claude.json`
2. **添加插件配置**: 指定插件路径和权限
3. **验证配置**: 检查 JSON 格式和路径
4. **重启 Claude Code**: 让插件加载
5. **测试功能**: 观察 Hook 输出，使用 `/memory-archive` 命令

配置完成后，插件将自动管理上下文压缩和记忆！
