import { FileUtils } from '../utils/fileUtils';
import { Logger } from '../utils/logger';

/**
 * 压缩条目
 */
export interface CompressionEntry {
  timestamp: string; // ISO 8601 时间戳
  stage: 'first' | 'second'; // 压缩阶段
  originalRange: [number, number]; // 压缩的消息范围 [start, end]
  summary: string; // 压缩摘要
  pointers: string[]; // 文件/网络指针
  originalTokens: number; // 压缩前的 token 数
  compressedTokens: number; // 压缩后的 token 数
}

/**
 * 压缩索引
 */
export interface CompressedIndex {
  version: string; // 索引版本
  lastUpdated: string; // 最后更新时间（ISO 8601）
  sessionId: string; // Session ID
  compressionHistory: CompressionEntry[]; // 压缩历史
  pointers: {
    archivedPath: string; // 完整内容的归档路径
    compressedPath: string; // 压缩内容的路径（.tmp）
    indexPath: string; // 索引文件的路径（.tmp.index）
  };
  statistics: {
    totalOriginalTokens: number; // 总原始 token 数
    totalCompressedTokens: number; // 总压缩后 token 数
    averageCompressionRatio: number; // 平均压缩比
    compressionCount: number; // 压缩次数
  };
}

/**
 * 压缩索引管理器
 * 管理压缩索引文件（.tmp.index）
 */
export class CompressedIndexManager {
  private static readonly VERSION = '1.0.0';
  private logger: Logger;

  /**
   * 构造函数
   */
  constructor() {
    this.logger = Logger.getInstance('CompressedIndex');
  }

  /**
   * 加载压缩索引
   * @param indexPath 索引文件路径
   * @returns 压缩索引对象（如果存在）
   */
  async load(indexPath: string): Promise<CompressedIndex | null> {
    try {
      const exists = await FileUtils.exists(indexPath);
      if (!exists) {
        this.logger.debug(`Index file not found: ${indexPath}`);
        return null;
      }

      const content = await FileUtils.readFile(indexPath);
      const index = JSON.parse(content) as CompressedIndex;

      this.logger.debug(`Loaded index with ${index.compressionHistory.length} entries`);
      return index;
    } catch (error) {
      this.logger.error('Failed to load compressed index', error);
      return null;
    }
  }

  /**
   * 保存压缩索引
   * @param indexPath 索引文件路径
   * @param index 压缩索引对象
   */
  async save(indexPath: string, index: CompressedIndex): Promise<void> {
    try {
      index.lastUpdated = new Date().toISOString();
      const content = JSON.stringify(index, null, 2);
      await FileUtils.writeFile(indexPath, content);
      this.logger.debug(`Saved index to ${indexPath}`);
    } catch (error) {
      this.logger.error('Failed to save compressed index', error);
      throw error;
    }
  }

  /**
   * 创建新的压缩索引
   * @param sessionId Session ID
   * @param archivedPath 完整内容归档路径
   * @param compressedPath 压缩内容路径
   * @param indexPath 索引文件路径
   * @returns 新的压缩索引对象
   */
  create(
    sessionId: string,
    archivedPath: string,
    compressedPath: string,
    indexPath: string
  ): CompressedIndex {
    const now = new Date().toISOString();

    return {
      version: CompressedIndexManager.VERSION,
      lastUpdated: now,
      sessionId,
      compressionHistory: [],
      pointers: {
        archivedPath,
        compressedPath,
        indexPath,
      },
      statistics: {
        totalOriginalTokens: 0,
        totalCompressedTokens: 0,
        averageCompressionRatio: 0,
        compressionCount: 0,
      },
    };
  }

  /**
   * 添加压缩条目
   * @param index 压缩索引对象
   * @param entry 压缩条目
   * @returns 更新后的索引
   */
  addEntry(index: CompressedIndex, entry: CompressionEntry): CompressedIndex {
    index.compressionHistory.push(entry);

    // 更新统计信息
    index.statistics.totalOriginalTokens += entry.originalTokens;
    index.statistics.totalCompressedTokens += entry.compressedTokens;
    index.statistics.compressionCount = index.compressionHistory.length;

    // 计算平均压缩比
    if (index.statistics.totalOriginalTokens > 0) {
      index.statistics.averageCompressionRatio =
        index.statistics.totalCompressedTokens / index.statistics.totalOriginalTokens;
    }

    index.lastUpdated = new Date().toISOString();

    return index;
  }

  /**
   * 获取最新压缩条目
   * @param index 压缩索引对象
   * @returns 最新压缩条目（如果存在）
   */
  getLatestEntry(index: CompressedIndex): CompressionEntry | null {
    if (index.compressionHistory.length === 0) {
      return null;
    }
    return index.compressionHistory[index.compressionHistory.length - 1];
  }

  /**
   * 获取所有压缩条目
   * @param index 压缩索引对象
   * @returns 压缩条目数组
   */
  getAllEntries(index: CompressedIndex): CompressionEntry[] {
    return index.compressionHistory;
  }

  /**
   * 获取指定阶段的压缩条目
   * @param index 压缩索引对象
   * @param stage 压缩阶段
   * @returns 指定阶段的压缩条目数组
   */
  getEntriesByStage(
    index: CompressedIndex,
    stage: 'first' | 'second'
  ): CompressionEntry[] {
    return index.compressionHistory.filter(entry => entry.stage === stage);
  }

  /**
   * 获取统计信息摘要
   * @param index 压缩索引对象
   * @returns 统计信息摘要
   */
  getStatisticsSummary(index: CompressedIndex): string {
    const stats = index.statistics;
    const ratio = (stats.averageCompressionRatio * 100).toFixed(2);

    return [
      `Total Compressions: ${stats.compressionCount}`,
      `Total Original Tokens: ${stats.totalOriginalTokens.toLocaleString()}`,
      `Total Compressed Tokens: ${stats.totalCompressedTokens.toLocaleString()}`,
      `Average Compression Ratio: ${ratio}%`,
      `Last Updated: ${index.lastUpdated}`,
    ].join('\n');
  }

  /**
   * 清空压缩历史
   * @param index 压缩索引对象
   * @returns 清空后的索引
   */
  clearHistory(index: CompressedIndex): CompressedIndex {
    index.compressionHistory = [];
    index.statistics = {
      totalOriginalTokens: 0,
      totalCompressedTokens: 0,
      averageCompressionRatio: 0,
      compressionCount: 0,
    };
    index.lastUpdated = new Date().toISOString();
    return index;
  }

  /**
   * 验证压缩索引
   * @param index 压缩索引对象
   * @returns 是否有效
   */
  validate(index: CompressedIndex): boolean {
    // 检查必要字段
    if (!index.version || !index.lastUpdated || !index.sessionId) {
      return false;
    }

    // 检查 pointers
    if (
      !index.pointers ||
      !index.pointers.archivedPath ||
      !index.pointers.compressedPath ||
      !index.pointers.indexPath
    ) {
      return false;
    }

    // 检查统计信息
    if (
      !index.statistics ||
      index.statistics.compressionCount !== index.compressionHistory.length
    ) {
      return false;
    }

    return true;
;
  }

  /**
   * 归档压缩索引
   * @param indexPath 当前索引路径
   * @param archiveDir 归档目录
   * @returns 归档后的文件路径
   */
  async archive(indexPath: string, archiveDir: string): Promise<string> {
    try {
      // 检查文件是否存在
      const exists = await FileUtils.exists(indexPath);
      if (!exists) {
        this.logger.warn(`Index file not found for archiving: ${indexPath}`);
        return '';
      }

      // 生成归档文件名
      const timestamp = Date.now();
      const archivePath = `${archiveDir}/index-${timestamp}.json`;

      // 复制文件到归档目录
      await FileUtils.copyFile(indexPath, archivePath);

      // 删除原文件
      await FileUtils.deleteFile(indexPath);

      this.logger.success(`Archived index to ${archivePath}`);
      return archivePath;
    } catch (error) {
      this.logger.error('Failed to archive compressed index', error);
      throw error;
    }
  }

  /**
   * 创建压缩条目
   * @param stage 压缩阶段
   * @param originalRange 消息范围
   * @param summary 摘要
   * @param pointers 指针列表
   * @param originalTokens 原始 token 数
   * @param compressedTokens 压缩后 token 数
   * @returns 压缩条目
   */
  createEntry(
    stage: 'first' | 'second',
    originalRange: [number, number],
    summary: string,
    pointers: string[],
    originalTokens: number,
    compressedTokens: number
  ): CompressionEntry {
    return {
      timestamp: new Date().toISOString(),
      stage,
      originalRange,
      summary,
      pointers,
      originalTokens,
      compressedTokens,
    };
  }
}
