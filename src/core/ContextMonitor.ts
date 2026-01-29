import { FileUtils } from '../utils/fileUtils';
import { TokenCounter } from './TokenCounter';
import { Logger } from '../utils/logger';

/**
 * 上下文使用情况
 */
export interface ContextUsage {
  totalTokens: number;
  totalChars: number;
  usedPercentage: number;
  thresholdReached: boolean;
  limit: number; // 上下文限制（token 数）
}

/**
 * 上下文监控器
 * 检测上下文使用量是否达到阈值
 */
export class ContextMonitor {
  private logger: Logger;
  private threshold: number; // 阈值百分比（0-100）
  private absoluteThreshold?: number; // 绝对阈值（token 数）
  private readonly contextLimit: number; // 上下文限制（token 数，默认 200K）

  /**
   * 构造函数
   * @param threshold 阈值百分比（默认 60）
   * @param absoluteThreshold 绝对阈值（token 数，可选）
   * @param contextLimit 上下文限制（token 数，默认 200K）
   */
  constructor(
    threshold: number = 60,
    absoluteThreshold?: number,
    contextLimit: number = 200000
  ) {
    this.threshold = Math.max(0, Math.min(100, threshold));
    this.absoluteThreshold = absoluteThreshold;
    this.contextLimit = contextLimit;
    this.logger = Logger.getInstance('ContextMonitor');
  }

  /**
   * 检查是否需要压缩
   * @param transcriptPath transcript 文件路径
   * @returns 是否需要压缩
   */
  async shouldCompact(transcriptPath: string): Promise<boolean> {
    try {
      const usage = await this.getContextUsage(transcriptPath);
      this.logger.debug(`Context usage: ${usage.usedPercentage.toFixed(2)}% (${usage.totalTokens} tokens)`);
      return usage.thresholdReached;
    } catch (error) {
      this.logger.error('Failed to check context usage', error);
      return false;
    }
  }

  /**
   * 获取上下文使用情况
   * @param transcriptPath transcript 文件路径
   * @returns 上下文使用情况
   */
  async getContextUsage(transcriptPath: string): Promise<ContextUsage> {
    // 检查文件是否存在
    const exists = await FileUtils.exists(transcriptPath);
    if (!exists) {
      throw new Error(`Transcript file not found: ${transcriptPath}`);
    }

    // 读取文件内容
    const content = await FileUtils.readFile(transcriptPath);

    // 统计 token 数量
    const totalTokens = TokenCounter.countTokens(content);
    const totalChars = TokenCounter.countChars(content);

    // 计算使用百分比
    const usedPercentage = (totalTokens / this.contextLimit) * 100;

    // 判断是否达到阈值
    let thresholdReached = false;
    if (this.absoluteThreshold) {
      // 优先使用绝对阈值
      thresholdReached = totalTokens >= this.absoluteThreshold;
    } else {
      // 使用百分比阈值
      thresholdReached = usedPercentage >= this.threshold;
    }

    return {
      totalTokens,
      totalChars,
      usedPercentage,
      thresholdReached,
      limit: this.contextLimit,
    };
  }

  /**
   * 从内容字符串检查是否需要压缩
   * @param content 文本内容
   * @returns 是否需要压缩
   */
  shouldCompactContent(content: string): boolean {
    const totalTokens = TokenCounter.countTokens(content);
    const usedPercentage = (totalTokens / this.contextLimit) * 100;

    let thresholdReached = false;
    if (this.absoluteThreshold) {
      thresholdReached = totalTokens >= this.absoluteThreshold;
    } else {
      thresholdReached = usedPercentage >= this.threshold;
    }

    return thresholdReached;
  }

  /**
   * 从内容字符串获取使用情况
   * @param content 文本内容
   * @returns 上下文使用情况
   */
  getContentUsage(content: string): ContextUsage {
    const totalTokens = TokenCounter.countTokens(content);
    const totalChars = TokenCounter.countChars(content);
    const usedPercentage = (totalTokens / this.contextLimit) * 100;

    let thresholdReached = false;
    if (this.absoluteThreshold) {
      thresholdReached = totalTokens >= this.absoluteThreshold;
    } else {
      thresholdReached = usedPercentage >= this.threshold;
    }

    return {
      totalTokens,
      totalChars,
      usedPercentage,
      thresholdReached,
      limit: this.contextLimit,
    };
  }

  /**
   * 检查是否达到第二阶段压缩阈值
   * @param content 文本内容
   * @param secondStageThreshold 第二阶段阈值百分比（默认 40）
   * @returns 是否需要第二阶段压缩
   */
  shouldSecondStage(
    content: string,
    secondStageThreshold: number = 40
  ): boolean {
    const totalTokens = TokenCounter.countTokens(content);
    const usedPercentage = (totalTokens / this.contextLimit) * 100;

    return usedPercentage >= secondStageThreshold;
  }

  /**
   * 设置阈值
   * @param threshold 阈值百分比
   */
  setThreshold(threshold: number): void {
    this.threshold = Math.max(0, Math.min(100, threshold));
  }

  /**
   * 设置绝对阈值
   * @param threshold 绝对阈值（token 数）
   */
  setAbsoluteThreshold(threshold: number): void {
    this.absoluteThreshold = threshold;
  }

  /**
   * 获取阈值
   * @returns 当前阈值百分比
   */
  getThreshold(): number {
    return this.threshold;
  }

  /**
   * 获取绝对阈值
   * @returns 绝对阈值（如果设置）
   */
  getAbsoluteThreshold(): number | undefined {
    return this.absoluteThreshold;
  }

  /**
   * 格式化使用情况为字符串
   * @param usage 上下文使用情况
   * @returns 格式化字符串
   */
  static formatUsage(usage: ContextUsage): string {
    return `Context Usage: ${usage.usedPercentage.toFixed(2)}% (${usage.totalTokens.toLocaleString()} tokens / ${usage.limit.toLocaleString()} limit)`;
  }
}
