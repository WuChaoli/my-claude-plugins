import * as path from 'path';
import { MemoryManager } from '../core/MemoryManager';
import { SessionManager } from '../core/SessionManager';
import { CompressedIndexManager } from '../core/CompressedIndex';
import { FileUtils } from '../utils/fileUtils';
import { Logger } from '../utils/logger';

/**
 * archive 主函数
 * 归档当前维护的 .tmp、.sessiontmp 和 .tmp.index 文件
 */
export async function main(): Promise<void> {
  const logger = Logger.getInstance('Archive');

  try {
    // 获取环境变量
    const pluginRoot = process.env.CLAUDE_PLUGIN_ROOT;
    const projectRoot = process.env.CLAUDE_PROJECT_ROOT || process.cwd();

    if (!pluginRoot) {
      logger.error('CLAUDE_PLUGIN_ROOT environment variable not found');
      process.exit();
    }

    logger.info(`Project root: ${projectRoot}`);
    logger.info(`Plugin root: ${pluginRoot}`);

    // 初始化管理器
    const memoryManager = new MemoryManager(projectRoot);
    const sessionManager = new SessionManager(projectRoot);
    const indexManager = new CompressedIndexManager();

    // 配置路径
    const archiveDir = path.join(projectRoot, '.claude', 'archived');
    const autoMemoryDir = path.join(projectRoot, '.claude', 'auto-memory');
    const tmpIndexPath = path.join(autoMemoryDir, '.tmp.index');

    // 确保归档目录存在
    await FileUtils.ensureDir(archiveDir);

    const archivedFiles: string[] = [];

    // 1. 归档 .tmp
    logger.info('Checking .tmp file...');
    const tmpExists = await memoryManager.exists();

    if (tmpExists) {
      logger.info('Archiving .tmp file...');
      const archivePath = await memoryManager.archive(archiveDir);
      if (archivePath) {
        archivedFiles.push(archivePath);
      }
    } else {
      logger.info('.tmp file does not exist, skipping');
    }

    // 2. 归档 .sessiontmp
    logger.info('Checking .sessiontmp file...');
    const sessionTmpExists = await sessionManager.exists();

    if (sessionTmpExists) {
      logger.info('Archiving .sessiontmp file...');
      const archivePath = await sessionManager.archive(archiveDir);
      if (archivePath) {
        archivedFiles.push(archivePath);
      }
    } else {
      logger.info('.sessiontmp file does not exist, skipping');
    }

    // 3. 归档 .tmp.index
    logger.info('Checking .tmp.index file...');
    const indexExists = await FileUtils.exists(tmpIndexPath);

    if (indexExists) {
      logger.info('Archiving .tmp.index file...');
      const archivePath = await indexManager.archive(tmpIndexPath, archiveDir);
      if (archivePath) {
        archivedFiles.push(archivePath);
      }
    } else {
      logger.info('.tmp.index file does not exist, skipping');
    }

    // 4. 输出结果
    logger.success(`Archive completed successfully!`);
    logger.success(`Archived ${archivedFiles.length} files:`);

    archivedFiles.forEach(archivePath => {
      logger.success(`  - ${archivePath}`);
    });

    if (archivedFiles.length === 0) {
      logger.info('No files were archived');
    }
  } catch (error) {
    logger.error('Archive operation failed', error);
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
