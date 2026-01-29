import * as path from 'path';
import { FileUtils } from '../utils/fileUtils';
import { Logger } from '../utils/logger';
import { TokenCounter } from './TokenCounter';

/**
 * Session 管理器
 * 管理 .sessiontmp 文件的保存和加载
 */
export class SessionManager {
  private logger: Logger;
  private sessionTmpPath: string;

  /**
   * 构造函数
   * @param projectRoot 项目根目录
   * @param sessionTmpPath 可选的 .sessiontmp 文件路径
   */
  constructor(
    projectRoot: string,
    sessionTmpPath?: string
  ) {
    this.logger = Logger.getInstance('SessionManager');

    // 默认路径：.claude/auto-memory/.sessiontmp
    if (sessionTmpPath) {
      this.sessionTmpPath = sessionTmpPath;
    } else {
      this.sessionTmpPath = path.join(
        projectRoot,
        '.claude',
        'auto-memory',
        '.sessiontmp'
      );
    }
  }

  /**
   * 保存 session 到 .sessiontmp（覆盖模式）
   * @param transcriptPath transcript 文件路径
   * @returns Promise<void>
   */
  async saveSession(transcriptPath: string): Promise<void> {
    try {
      // 检查 transcript 文件是否存在
      const exists = await FileUtils.exists(transcriptPath);
      if (!exists) {
        this.logger.warn(`Transcript file not found: ${transcriptPath}`);
        return;
      }

      // 读取 transcript 内容
      const content = await FileUtils.readFile(transcriptPath);

      // 写入 .sessiontmp（覆盖模式）
      await FileUtils.writeFile(this.sessionTmpPath, content);

      this.logger.success(`Saved session to .sessiontmp (${content.length} chars)`);
    } catch (error) {
      this.logger.error('Failed to save session', error);
      throw error;
    }
  }

  /**
   * 保存内容到 .sessiontmp
   * @param content 要保存的内容
   * @returns Promise<void>
   */
  async saveContent(content: string): Promise<void> {
    try {
      await FileUtils.writeFile(this.sessionTmpPath, content);
      this.logger.debug(`Saved content to .sessiontmp (${content.length} chars)`);
    } catch (error) {
      this.logger.error('Failed to save content to .sessiontmp', error);
      throw error;
    }
  }

  /**
   * 加载 .sessiontmp
   * @returns .sessiontmp 内容（如果存在）
   */
  async loadSession(): Promise<string | null> {
    try {
      const exists = await FileUtils.exists(this.sessionTmpPath);
      if (!exists) {
        this.logger.debug('.sessiontmp file does not exist');
        return null;
      }

      const content = await FileUtils.readFile(this.sessionTmpPath);
      this.logger.debug(`Loaded session from .sessiontmp (${content.length} chars)`);
      return content;
    } catch (error) {
      this.logger.error('Failed to load session', error);
      throw error;
    }
  }

  /**
   * 检查 .sessiontmp 是否存在
   * @returns 是否存在
   */
  async exists(): Promise<boolean> {
    return await FileUtils.exists(this.sessionTmpPath);
  }

  /**
   * 清空 .sessiontmp
   * @returns Promise<void>
   */
  async clear(): Promise<void> {
    try {
      await FileUtils.clearFile(this.sessionTmpPath);
      this.logger.debug('Cleared .sessiontmp file');
    } catch (error) {
      this.logger.error('Failed to clear .sessiontmp', error);
      throw error;
    }
  }

  /**
   * 删除 .sessiontmp
   * @returns Promise<void>
   */
  async delete(): Promise<void> {
    try {
      await FileUtils.deleteFile(this.sessionTmpPath);
      this.logger.debug('Deleted .sessiontmp file');
    } catch (error) {
      this.logger.error('Failed to delete .sessiontmp', error);
      throw error;
    }
  }

  /**
   * 归档 .sessiontmp 文件
   * @param archiveDir 归档目录
   * @returns 归档文件路径
   */
  async archive(archiveDir: string): Promise<string> {
    try {
      const exists = await FileUtils.exists(this.sessionTmpPath);
      if (!exists) {
        this.logger.warn('.sessiontmp file does not exist, nothing to archive');
        return '';
      }

      // 确保归档目录存在
      await FileUtils.ensureDir(archiveDir);

      // 生成时间戳文件名
      const timestamp = Date.now();
      const archivePath = path.join(
        archiveDir,
        `session-${timestamp}.jsonl`
      );

      // 复制文件到归档目录
      await FileUtils.copyFile(this.sessionTmpPath, archivePath);

      // 删除原文件
      await this.delete();

      this.logger.success(`Archived .sessiontmp to ${archivePath}`);
      return archivePath;
    } catch (error) {
      this.logger.error('Failed to archive .sessiontmp', error);
      throw error;
    }
  }

  /**
   * 获取 .sessiontmp 文件大小
   * @returns 文件大小（字节）
   */
  async getSize(): Promise<number> {
    try {
      const exists = await FileUtils.exists(this.sessionTmpPath);
      if (!exists) {
        return 0;
      }

      return await FileUtils.getFileSize(this.sessionTmpPath);
    } catch (error) {
      this.logger.error('Failed to get .sessiontmp file size', error);
      throw error;
    }
  }

  /**
   * 获取 .sessiontmp 的 token 数量
   * @returns token 数量
   */
  async getTokenCount(): Promise<number> {
    try {
      const content = await this.loadSession();
      if (!content) {
        return 0;
      }

      return TokenCounter.countTokens(content);
    } catch (error) {
      this.logger.error('Failed to count tokens in .sessiontmp', error);
      throw error;
    }
  }

  /**
   * 获取 .sessiontmp 文件路径
   * @returns .sessiontmp 文件路径
   */
  getSessionTmpPath(): string {
    return this.sessionTmpPath;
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
    const content = exists ? await this.loadSession() : null;

    return {
      exists,
      size: exists ? await this.getSize() : 0,
      tokens: content ? TokenCounter.countTokens(content) : 0,
      chars: content ? content.length : 0,
      path: this.sessionTmpPath,
    };
  }

  /**
   * 格式化统计信息
   * @returns 格式化后的统计信息字符串
   */
  async getFormattedStats(): Promise<string> {
    const stats = await this.getStats();

    return [
      `.sessiontmp File: ${stats.exists ? 'exists' : 'not found'}`,
      `Path: ${stats.path}`,
      `Size: ${stats.size.toLocaleString()} bytes`,
      `Chars: ${stats.chars.toLocaleString()}`,
      `Tokens: ${stats.tokens.toLocaleString()}`,
    ].join('\n');
  }

  /**
   * 压缩并保存 session
   * 对内容进行压缩后保存
   * @param content 原始内容
   * @param maxLength 最大长度（可选）
   * @returns Promise<void>
   */
  async saveCompressedSession(content: string, maxLength?: number): Promise<void> {
    try {
      // 基本压缩：移除多余空行和空白
      let compressed = content
       .replace(/\n{3,}/g, '\n\n') // 多个空行压缩为两个
        .replace(/^\s+$/gm, '') // 移除只包含空白的行
        .trim();

      // 如果设置了最大长度且内容仍然过长
      if (maxLength && compressed.length > maxLength) {
        // 保留开头和结尾
        const halfLength = Math.floor(maxLength / 2);
        const start = compressed.substring(0, halfLength);
        const end = compressed.substring(compressed.length - halfLength);
        compressed = `${start}\n\n... [session truncated] ...\n\n${end}`;
      }

      await this.saveContent(compressed);

      this.logger.success(
        `Saved compressed session (${compressed.length} chars, saved ${Math.round(
          (compressed.length / content.length) * 100
        )}%)`
      );
    } catch (error) {
      this.logger.error('Failed to save compressed session', error);
      throw error;
    }
  }
}
