#!/bin/bash

# Claude Memory Plugin - Build Script
# 编译 TypeScript 源代码

set -e

LOG_PREFIX="[ClaudeMemory][Build]"

log_info() {
    echo "$LOG_PREFIX [INFO] $*"
}

log_error() {
    echo "$LOG_PREFIX [ERROR] $*" >&2
}

log_success() {
    echo "$LOG_PREFIX [SUCCESS] $*"
}

log_info "Building claude-memory plugin..."

# 运行 TypeScript 编译
npm run build

# 添加执行权限到 shell 脚本
chmod +x scripts/*.sh

log_success "Build completed successfully!"
