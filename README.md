# Claude Memory Plugin

自动上下文记忆管理和压缩插件

## 功能概述

Claude Memory Plugin 为 Claude Code 提供智能的上下文管理功能，包括：

- **自动上下文压缩**：当上下文接近限制时，自动执行两阶段压缩
- **智能内容识别**：识别文件内容、网络内容和代码块
- **持久化存储**：将压缩后的上下文保存到 `.tmp` 文件
- **Session 恢复**：自动加载之前的 session 备份
- **压缩索引**：跟踪压缩历史和文件/网络指针

## 工作流程

### 1. Session Start

- 检查是否存在 `.sessiontmp` 文件
  - 存在：加载 `.sessiontmp` 内容到上下文
  - 不存在：检查 `.tmp` 文件
    - 存在：加载 `.tmp`（压缩状态）到上下文
    - 不存在：创建新的空 `.tmp`

### 2. PreCompact（上下文压缩）

当上下文使用量达到阈值（默认 60% 或 128K tokens）时触发：

1. 读取当前完整上下文
2. 将完整上下文保存到归档（`.claude/archived/context-<timestamp>.jsonl`）
3. **第一阶段压缩**
   - 只压缩前 50% 的内容
   - 保留后面 50% 不动
   - 文件内容 → `[File: path]`
   - 网络内容 → `[Web: url]`
   - 生成压缩索引（`.tmp.index`）
4. 检查是否仍超过阈值（40%）
   - 是 → **第二阶段压缩**
     - 从 `.tmp.index` 读取压缩索引
     - 保留末尾 30-40%
     - 前面内容进一步压缩
     - 更新 `.tmp.index`
   - 否 → 使用第一阶段结果
5. 覆盖 `.tmp` 为压缩后的内容
6. 更新 `.tmp.index`

### 3. Session End

- 将当前上下文压缩
- 覆盖保存到 `.sessiontmp`

## 文件结构

```
claude-memory/
├── plugin.json                    # 插件清单
├── README.md                      # 本文档
├── package.json                   # 依赖配置
├── tsconfig.json                  # TypeScript 配置
│
├── src/                           # TypeScript 源代码
│   ├── core/                      # 核心组件
│   │   ├── ContextMonitor.ts      # 上下文监控器
│   │   ├── ContextCompressor.ts    # 上下文压缩器
│   │   ├── MemoryManager.ts        # 记忆管理器
│   │   ├── SessionManager.ts       # Session 管理器
│   │   ├── TokenCounter.ts         # Token 计数器
│   │   ├── ContentAnalyzer.ts      # 内容分析器
│   │   ├── CompressedIndex.ts      # 压缩索引
│   │   └── RollingBuffer.ts       # 滚动缓冲区
│   ├── scripts/                   # Hook 脚本
│   │   ├── load-session.ts
│   │   ├── save-session.ts
│   │   ├── handle-compact.ts
│   │   └── archive.ts
│   ├── utils/                     # 工具类
│   │   ├── fileUtils.ts
│   │   ├── logger.ts
│   │   └── pathUtils.ts
│   └── index.ts                    # 主入口
│
├── scripts/                       # Shell 入口脚本
│   ├── load-session.sh
│   ├── save-session.sh
│   ├── handle-compact.sh
│   └── build.sh
│
├── commands/                      # 命令
│   └── memory-archive.md          # 归档命令
│
├── hooks/                         # Hook 配置
│   └── hooks.json
│
└── settings.local.json            # 插件设置
```

## 核心概念

### 压缩策略：预压缩策略

**核心思想**：避免在第二阶段压缩时加载大文件到上下文

**优势**：
- 避免在第二阶段压缩时加载大文件
- 压缩索引结构化存储，便于快速访问
- 原始内容安全归档，不会丢失

### .tmp 管理策略：覆盖模式

**核心思想**：`.tmp` 始终保持压缩状态，避免文件无限增长

**优势**：
- `.tmp` 大小始终受控
- 避免文件无限增长
- 压缩内容始终保持，便于恢复

### 压缩索引

压缩索引文件（`.tmp.index`）存储：

- 压缩历史（每个压缩阶段的信息）
- 文件/网络指针
- 统计信息（原始 token、压缩 token、压缩比）
- 归档路径

## 安装和使用

### 1. 安装插件

**方法一：从 npm 安装（推荐）**

```bash
npm install -g claude-memory
```

**方法二：从 GitHub 安装**

```bash
git clone https://github.com/yourusername/claude-memory.git
cd claude-memory
npm install
npm run build
```

### 2. 配置 Claude Code

在 Claude Code 的配置文件 (`~/.claude.json`) 中添加插件：

```json
{
  "plugins": [
    {
      "path": "/path/to/claude-memory",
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
            },
            "fileManagement": {
              "tmpMode": "overwrite"
            },
            "paths": {
              "autoMemoryDir": ".claude/auto-memory",
              "tempFile": ".tmp",
              "tempIndexFile": ".tmp.index",
              "sessionTempFile": ".sessiontmp",
              "archiveDir": ".claude/archived"
            }
          }
        }
      }
    }
  ]
}
```

### 3. 使用

插件会自动工作：

- **SessionStart**：自动加载之前的 session 或压缩上下文
- **PreCompact**：当上下文接近限制时自动压缩
- **SessionEnd**：自动保存当前 session

### 5. 手动归档

使用 `/memory-archive` 命令手动归档当前维护的文件：

```
/memory-archive
```

## 配置

### settings.local.json

```json
{
  "permissions": {
    "allow": ["Bash(*)", "Read", "Write", "Glob"]
  },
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
    },
    "fileManagement": {
      "tmpMode": "overwrite"
    },
    "paths": {
      "autoMemoryDir": ".claude/auto-memory",
      "tempFile": ".tmp",
      "tempIndexFile": ".tmp.index",
      "sessionTempFile": ".sessiontmp",
      "archiveDir": ".claude/archived"
    }
  }
}
```

### 配置说明

- `threshold.value`：触发压缩的阈值百分比（默认 60）
- `compression.firstStage.keepRatio`：第一阶段保留比例（默认 0.5）
- `compression.firstStage.strategy`：第一阶段压缩策略（selective 或 comprehensive）
- `compression.secondStage.keepRatio`：第二阶段保留比例（默认 0.35）
- `compression.secondStage.strategy`：第二阶段压缩策略（selective 或 comprehensive）
- `compression.secondStageThreshold`：触发第二阶段的阈值百分比（默认 40）

## Hooks 配置

### hooks/hooks.json

```json
{
  "description": "自动上下文记忆管理 Hooks",
  "hooks": {
    "SessionStart": [{
      "type": "command",
      "command": "bash ${CLAUDE_PLUGIN_ROOT}/scripts/load-session.sh",
      "timeout": 30,
      "description": "加载之前的 session 备份"
    }],
    "SessionEnd": [{
      "type": "command",
      "command": "bash ${CLAUDE_PLUGIN_ROOT}/scripts/save-session.sh",
      "timeout": 30,
      "description": "保存当前 session 到 .sessiontmp"
    }],
    "PreCompact": [{
      "type": "command",
      "command": "bash ${CLAUDE_PLUGIN_ROOT}/scripts/handle-compact.sh",
      "timeout": 60,
      "description": "触发压缩和持久化"
    }]
  }
}
```

## 核心组件

### ContextMonitor

检测上下文使用量是否达到阈值

### ContextCompressor

实现两阶段压缩策略（预压缩）

### MemoryManager

管理 `.tmp` 文件（覆盖模式）

### SessionManager

管理 `.sessiontmp` 文件

### CompressedIndexManager

管理压缩索引文件

### ContentAnalyzerator

识别文件内容、网络内容和代码块

### TokenCounter

估算文本的 token 使用量

### RollingBuffer

管理最近的消息内容

## 开发

### 运行测试

```bash
npm test
```

### 构建项目

```bash
npm run build
```

### 监视模式编译

```bash
npm run build:watch
```

## 故障排除

### 脚本未找到错误

如果遇到 "Compiled script not found" 错误，请先运行：

```bash
npm run build
```

### 权限错误

确保插件有足够的权限：
- 文件读写权限
- Bash 执行权限

在 `settings.local.json` 中配置：

```json
{
  "permissions": {
    "allow": ["Bash(*)", "Read", "Write", "Glob"]
  }
}
```

## 性能优化

- 压缩操作在独立进程中执行，不阻塞主线程
- 使用覆盖模式避免文件无限增长
- 预压缩策略减少内存使用
- Token 计数使用简化算法，避免外部依赖

## 贡献

欢迎提交 Issue 和 Pull Request！

## 许可证

MIT

## 作者

Claude Memory Plugin Team

## 版本历史

### 1.0.0 (2026-01-28)

- 初始版本
- 实现两阶段压缩（预压缩策略）
- 实现 .tmp 覆盖模式
- 实现压缩索引管理
- 实现自动 hooks
- 实现 memory-archive 命令
