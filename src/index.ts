/**
 * Claude Memory Plugin - 主入口文件
 *
 * 本插件提供自动上下文记忆管理和压缩功能
 */

// 导出核心组件
export { TokenCounter } from './core/TokenCounter';
export { ContentAnalyzer } from './core/ContentAnalyzer';
export { ContextMonitor, ContextUsage } from './core/ContextMonitor';
export { CompressedIndexManager, CompressedIndex, CompressionEntry } from './core/CompressedIndex';
export { ContextCompressor, Transcript, TranscriptMessage, CompressedResult } from './core/ContextCompressor';
export { MemoryManager } from './core/MemoryManager';
export { SessionManager } from './core/SessionManager';
export { RollingBuffer, Message } from './core/RollingBuffer';

// 导出工具类
export { FileUtils } from './utils/fileUtils';
export { Logger, logger } from './utils/logger';
export { PathUtils } from './utils/utils';

/**
 * 插件版本
 */
export const VERSION = '1.0.0';

/**
 * 插件名称
 */
export const NAME = 'claude-memory';

/**
 * 插件描述
 */
export const DESCRIPTION = 'Automatic context management and compression plugin';

/**
 * 主函数（可选）
 * 可用于直接运行插件进行测试
 */
export async function main(): Promise<void> {
  console.log(`${NAME} v${VERSION}`);
  console.log(DESCRIPTION);
}

// 如果直接运行此文件
if (require.main === module) {
  main().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}
