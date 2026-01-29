import * as path from 'path';
import { MemoryManager } from '../core/MemoryManager';
import { SessionManager } from '../core/SessionManager';
import { FileUtils } from '../utils/fileUtils';
import { Logger } from '../utils/logger';

/**
 * load-session 主函数
 * SessionStart hook 处理逻辑
 */
export async function main(): Promise<void> {
  const logger = Logger.getInstance('LoadSession');

  try {
    // 获取环境变量
    const pluginRoot = process.env.CLAUDE_PLUGIN_ROOT;
    const projectRoot = process.env.CLAUDE_PROJECT_ROOT || process.cwd();

    if (!pluginRoot) {
      logger.error('CLAUDE_PLUGIN_ROOT environment variable not found');
      process.exit(1);
    }

    logger.info(`Project root: ${projectRoot}`);
    logger.info(`Plugin root: ${pluginRoot}`);

    // 初始化管理器
    const memoryManager = new MemoryManager(projectRoot);
    const sessionManager = new SessionManager(projectRoot);

    // 1. 检查是否存在 .sessiontmp
    const sessionTmpExists = await sessionManager.exists();

    if (sessionTmpExists) {
      logger.info('Found .sessiontmp, loading previous session...');

      // 加载 .sessiontmp 内容
      const sessionContent = await sessionManager.loadSession();

      if (sessionContent) {
        // 输出系统消息，将 session 内容添加到上下文
        const systemMessage = `[Previous Session Loaded]\n${sessionContent}`;
        console.error(`<system_message>${systemMessage}</system_message>`);

        logger.success('Session loaded from .sessiontmp');
      }
    } else {
      logger.info('No .sessiontmp found, checking .tmp...');

      // 2. 检查是否存在 .tmp
      const tmpExists = await memoryManager.exists();

      if (tmpExists) {
        logger.info('Found .tmp, loading compressed memory...');

        // 加载 .tmp 内容
        const tmpContent = await memoryManager.loadContent();

        if (tmpContent) {
          // 输出系统消息，将压缩后的上下文添加到上下文
          const systemMessage = `[Compressed Context Loaded]\n${tmpContent}`;
          console.error(`<system_message>${systemMessage}</system_message>`);

          logger.success('Compressed context loaded from .tmp');
        }
      } else {
        logger.info('No previous session or memory found, starting fresh...');
      }
    }

    // 3. 输出统计信息（通过 stderr）
    const sessionStats = await sessionManager.getStats();
    const memoryStats = await memoryManager.getStats();

    logger.debug('Session Statistics:');
    logger.debug(sessionStats.path);
    logger.debug(
      `Exists: ${sessionStats.exists}, Tokens: ${sessionStats.tokens}`
    );

    logger.debug('Memory Statistics:');
    logger.debug(memoryStats.path);
    logger.debug(
      `Exists: ${memoryStats.exists}, Tokens: ${memoryStats.tokens}`
    );

    logger.success('Load-session hook completed successfully');
  } catch (error) {
    logger.error('Load-session hook failed', error);
    process.exit(1);
  }
}

// 如果直接运行此脚本
if (require.main === module) {
  main().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}
