import * as path from 'path';
import { FileUtils } from '../utils/fileUtils';
import { PathUtils } from '../utils/utils';
import { Logger } from '../utils/logger';
import { TokenCounter } from './TokenCounter';

/**
 * 记忆管理器
 * 管理 .tmp 文件（覆盖模式）
 */
export class MemoryManager {
  private logger: Logger;
  private tmpFilePath: string;
  private readonly mode: 'overwrite'; // 只支持覆盖模式

  /**
   * 构造函数
   * @param projectRoot 项目根目录
   * @param tmpFilePath 可选的 .tmp 文件路径
   */
  constructor(
    projectRoot: string,
    tmpFilePath?: string
  ) {
    this.logger = Logger.getInstance('MemoryManager');
    this.mode = 'overwrite';

    // 默认路径：.claude/auto-memory/.tmp
    if (tmpFilePath) {
      this.tmpFilePath = tmpFilePath;
    } else {
      this.tmpFilePath = path.join(projectRoot, '.claude', 'auto-memory', '.tmp');
    }
  }

  /**
   * 保存内容到 .tmp（总是覆盖模式）
   * @param content 要保存的内容
   * @returns Promise<void>
   */
  async saveContent(content: string): Promise<void> {
    try {
      await FileUtils.writeFile(this.tmpFilePath, content);
      this.logger.debug(`Saved content to .tmp (${content.length} chars)`);
    } catch (error) {
      this.logger.error('Failed to save content to .tmp', error);
      throw error;
    }
  }

  /**
   * 读取 .tmp 内容
   * @returns .tmp 内容（如果文件存在）
   */
  async loadContent(): Promise<string | null> {
    try {
      const exists = await FileUtils.exists(this.tmpFilePath);
      if (!exists) {
        this.logger.debug('.tmp file does not exist');
        return null;
      }

      const content = await FileUtils.readFile(this.tmpFilePath);
      this.logger.debug(`Loaded content from .tmp (${content.length} chars)`);
      return content;
    } catch (error) {
      this.logger.error('Failed to load content from .tmp', error);
      throw error;
    }
  }

  /**
   * 检查 .tmp 是否存在
   * @returns 是否存在
   */
  async exists(): Promise<boolean> {
    return await FileUtils.exists(this.tmpFilePath);
  }

  /**
   * 清空 .tmp
   * @returns Promise<void>
   */
  async clear(): Promise<void> {
    try {
      await FileUtils.clearFile(this.tmpFilePath);
      this.logger.debug('Cleared .tmp file');
    } catch (error) {
      this.logger.error('Failed to clear .tmp', error);
      throw error;
    }
  }

  /**
   * 删除 .tmp
   * @returns Promise<void>
   */
  async delete(): Promise<void> {
    try {
      await FileUtils.deleteFile(this.tmpFilePath);
      this.logger.debug('Deleted .tmp file');
    } catch (error) {
      this.logger.error('Failed to delete .tmp', error);
      throw error;
    }
  }

  /**
   * 归档原始内容
   * @param content 原始内容
   * @param archiveDir 归档目录
   * @returns 归档文件路径
   */
  async archiveOriginalContent(
    content: string,
    archiveDir: string
  ): Promise<string> {
    try {
      // 确保归档目录存在
      await FileUtils.ensureDir(archiveDir);

      // 生成时间戳文件名
      const timestamp = Date.now();
      const archivePath = path.join(
        archiveDir,
        `context-${timestamp}.jsonl`
      );

      // 写入归档文件
      await FileUtils.writeFile(archivePath, content);

      this.logger.success(`Archived original content to ${archivePath}`);
      return archivePath;
    } catch (error) {
      this.logger.error('Failed to archive original content', error);
      throw error;
    }
  }

  /**
   * 获取 .tmp 文件大小
   * @returns 文件大小（字节）
   */
  async getSize(): Promise<number> {
    try {
      const exists = await FileUtils.exists(this.tmpFilePath);
      if (!exists) {
        return 0;
      }

      return await FileUtils.getFileSize(this.tmpFilePath);
    } catch (error) {
      this.logger.error('Failed to get .tmp file size', error);
      throw error;
    }
  }

  /**
   * 获取 .tmp 的 token 数量
   * @returns token 数量
   */
  async getTokenCount(): Promise<number> {
    try {
      const content = await this.loadContent();
      if (!content) {
        return 0;
      }

      return TokenCounter.countTokens(content);
    } catch (error) {
      this.logger.error('Failed to count tokens in .tmp', error);
      throw error;
    }
  }

  /**
   * 追加内容到 .tmp（不推荐使用，保持覆盖模式）
   * @param content 要追加的内容
   * @returns Promise<void>
   * @throws 总是抛出错误（不支持追加模式）
   */
  async appendContent(content: string): Promise<void> {
    throw new Error(
      'Append mode is not supported. Use saveContent() for overwrite mode.'
    );
  }

  /**
   * 获取 .tmp 文件路径
   * @returns .tmp 文件路径
   */
  getTmpFilePath(): string {
    return this.tmpFilePath;
  }

  /**
   * 获取统计信息
   * @returns 统计信息
   */
  async getStats(): Promise<{
    exists: boolean;
    size: number;
    tokens: number;
    chars: number;
    path: string;
  }> {
    const exists = await this.exists();
    const content = exists ? await this.loadContent() : null;

    return {
      exists,
      size: exists ? await this.getSize() : 0,
      tokens: content ? TokenCounter.countTokens(content) : 0,
      chars: content ? content.length : 0,
      path: this.tmpFilePath,
    };
  }

  /**
   * 格式化统计信息
   * @returns 格式化后的统计信息字符串
   */
  async getFormattedStats(): Promise<string> {
    const stats = await this.getStats();

    return [
      `.tmp File: ${stats.exists ? 'exists' : 'not found'}`,
      `Path: ${stats.path}`,
      `Size: ${stats.size.toLocaleString()} bytes`,
      `Chars: ${stats.chars.toLocaleString()}`,
      `Tokens: ${stats.tokens.toLocaleString()}`,
    ].join('\n');
  }

  /**
   * 归档 .tmp 文件
   * @param archiveDir 归档目录
   * @returns 归档文件路径
   */
  async archive(archiveDir: string): Promise<string> {
    try {
      const exists = await this.exists();
      if (!exists) {
        this.logger.warn('.tmp file does not exist, nothing to archive');
        return '';
      }

      // 确保归档目录存在
      await FileUtils.ensureDir(archiveDir);

      // 生成时间戳文件名
      const timestamp = Date.now();
      const archivePath = path.join(archiveDir, `memory-${timestamp}.md`);

      // 复制文件到归档目录
      await FileUtils.copyFile(this.tmpFilePath, archivePath);

      // 删除原文件
      await this.delete();

      this.logger.success(`Archived .tmp to ${archivePath}`);
      return archivePath;
    } catch (error) {
      this.logger.error('Failed to archive .tmp', error);
      throw error;
    }
  }
}
