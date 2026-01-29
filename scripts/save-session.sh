#!/bin/bash

# Claude Memory Plugin - SessionEnd Hook
# 保存当前 session 到 .sessiontmp

# 设置错误时退出
set -e

# 获取插件根目录
PLUGIN_ROOT="${CLAUDE_PLUGIN_ROOT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"

# 设置日志前缀
LOG_PREFIX="[ClaudeMemory][SaveSession]"

# 日志函数
log_info() {
    echo "$LOG_PREFIX [INFO] $*" >&2
}

log_error() {
    echo "$LOG_PREFIX [ERROR] $*" >&2
}

log_debug() {
    if [ "${DEBUG:-0}" = "1" ]; then
        echo "$LOG_PREFIX [DEBUG] $*" >&2
    fi
}

log_success() {
    echo "$LOG_PREFIX [SUCCESS] $*" >&2
}

# 检查编译后的脚本是否存在
COMPILED_SCRIPT="${PLUGIN_ROOT}/dist/scripts/save-session.js"

if [ ! -f "$COMPILED_SCRIPT" ]; then
    log_error "Compiled script not found: $COMPILED_SCRIPT"
    log_info "Please run 'npm run build' first"
    exit 1
fi

# 运行编译后的脚本
log_info "Executing save-session hook..."
log_debug "Plugin root: $PLUGIN_ROOT"
log_debug "Script: $COMPILED_SCRIPT"

if node "$COMPILED_SCRIPT"; then
    log_success "Save-session hook completed"
    exit 0
else
    exit_code=$?
    log_error "Save-session hook failed with exit code: $exit_code"
    exit $exit_code
fi
