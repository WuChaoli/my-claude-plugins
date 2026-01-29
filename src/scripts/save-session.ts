import * as path from 'path';
import { SessionManager } from '../core/SessionManager';
import { Logger } from '../utils/logger';

/**
 * save-session 主函数
 * SessionEnd hook 处理逻辑
 */
export async function main(): Promise<void> {
  const logger = Logger.getInstance('SaveSession');

  try {
    // 获取环境变量
    const pluginRoot = process.env.CLAUDE_PLUGIN_ROOT;
    const projectRoot = process.env.CLAUDE_PROJECT_ROOT || process.cwd();
    const transcriptPath = process.env.CLAUDE_TRANSCRIPT_PATH;

    if (!pluginRoot) {
      logger.error('CLAUDE_PLUGIN_ROOT environment variable not found');
      process.exit(1);
    }

    logger.info(`Project root: ${projectRoot}`);
    logger.info(`Plugin root: ${pluginRoot}`);

    // 初始化 SessionManager
    const sessionManager = new SessionManager(projectRoot);

    // 1. 检查是否有 transcript 文件路径
    if (transcriptPath) {
      logger.info(`Saving session from transcript: ${transcriptPath}`);

      // 从 transcript 保存 session
      await sessionManager.saveSession(transcriptPath);
    } else {
      logger.warn('No transcript path provided, nothing to save');
    }

    // 2. 输出统计信息
    const stats = await sessionManager.getStats();

    logger.debug('Session Statistics:');
    logger.debug(stats.path);
    logger.debug(
      `Exists: ${stats.exists}, Tokens: ${stats.tokens}, Size: ${stats.size} bytes`
    );

    logger.success('Save-session hook completed successfully');
  } catch (error) {
    logger.error('Save-session hook failed', error);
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
