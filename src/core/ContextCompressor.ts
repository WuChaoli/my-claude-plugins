import { TokenCounter } from './TokenCounter';
import { ContentAnalyzer, ContentAnalysis } from './ContentAnalyzer';
import { CompressedIndexManager, CompressionEntry, CompressedIndex } from './CompressedIndex';
import { RollingBuffer, Message } from './RollingBuffer';
import { Logger } from '../utils/logger';

/**
 * Transcript 消息接口
 */
export interface TranscriptMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp?: string;
}

/**
 * Transcript 接口
 */
export interface Transcript {
  messages: TranscriptMessage[];
  metadata?: {
    sessionId?: string;
    timestamp?: string;
    [key: string]: any;
  };
}

/**
 * 压缩结果
 */
export interface CompressedResult {
  transcript: Transcript;
  summary: string;
  pointers: string[];
  originalTokens: number;
  compressedTokens: number;
  compressionRatio: number;
  stage: 'first' | 'second';
}

/**
 * 压缩配置
 */
export interface CompressionConfig {
  firstStage: {
    keepRatio: number; // 保留比例（0-1）
    strategy: 'selective' | 'comprehensive';
  };
  secondStage: {
    keepRatio: number; // 保留比例（0-1）
    strategy: 'selective' | 'comprehensive';
  };
  secondStageThreshold: number; // 触发第二阶段的阈值百分比
}

/**
 * 上下文压缩器
 * 实现两阶段压缩策略（预压缩）
 */
export class ContextCompressor {
  private logger: Logger;
  private config: CompressionConfig;
  private indexManager: CompressedIndexManager;

  /**
   * 构造函数
   * @param config 压缩配置
   */
  constructor(config?: Partial<CompressionConfig>) {
    this.logger = Logger.getInstance('ContextCompressor');
    this.indexManager = new CompressedIndexManager();

    // 默认配置
    this.config = {
      firstStage: config?.firstStage || {
        keepRatio: 0.5,
        strategy: 'selective',
      },
      secondStage: config?.secondStage || {
        keepRatio: 0.35,
        strategy: 'comprehensive',
      },
      secondStageThreshold: config?.secondStageThreshold || 40,
    };
  }

  /**
   * 第一阶段压缩
   * 只压缩前 50%，保留后面 50% 不动
   * @param transcript 完整 transcript
   * @param sessionId Session ID
   * @returns 压缩结果
   */
  async firstStageCompress(
    transcript: Transcript,
    sessionId: string
  ): Promise<CompressedResult> {
    this.logger.info('Starting first-stage compression...');

    // 统计原始 token 数
    const originalTokens = this.countTranscriptTokens(transcript);

    // 计算分割点
    const splitIndex = Math.floor(
      transcript.messages.length * this.config.firstStage.keepRatio
    );

    // 分割消息：前 50% 和 后 50%
    const firstPart = transcript.messages.slice(0, splitIndex);
    const secondPart = transcript.messages.slice(splitIndex);

    this.logger.debug(
      `Split transcript: ${firstPart.length} messages (first part), ${secondPart.length} messages (second part)`
    );

    // 压缩前 50%
    const compressedFirst = await this.compressMessages(
      firstPart,
      this.config.firstStage.strategy
    );

    // 合并压缩后的前 50% + 未动的后 50%
    const compressedTranscript: Transcript = {
      messages: [...compressedFirst, ...secondPart],
      metadata: transcript.metadata,
    };

    // 统计压缩后 token 数
    const compressedTokens = this.countTranscriptTokens(compressedTranscript);
    const compressionRatio = originalTokens > 0 ? compressedTokens / originalTokens : 1;

    // 提取指针
    const pointers = this.extractPointers(firstPart);

    // 生成摘要
    const summary = this.generateSummary(firstPart, 'first');

    this.logger.success(
      `First-stage compression complete: ${originalTokens} → ${compressedTokens} tokens (${(
        compressionRatio * 100
      ).toFixed(2)}%)`
    );

    return {
      transcript: compressedTranscript,
      summary,
      pointers,
      originalTokens,
      compressedTokens,
      compressionRatio,
      stage: 'first',
    };
  }

  /**
   * 第二阶段压缩
   * 从压缩索引读取，保留末尾 30-40%，前面内容进一步压缩
   * @param compressedIndex 压缩索引
   * @param transcript 当前 transcript
   * @returns 压缩结果
   */
  async secondStageCompress(
    compressedIndex: CompressedIndex,
    transcript: Transcript
  ): Promise<CompressedResult> {
    this.logger.info('Starting second-stage compression...');

    // 统计原始 token 数
    const originalTokens = this.countTranscriptTokens(transcript);

    // 计算保留的末尾数量
    const keepCount = Math.floor(
      transcript.messages.length * this.config.secondStage.keepRatio
    );

    // 分割：前面所有消息和末尾保留的消息
    const firstPart = transcript.messages.slice(0, -keepCount);
    const lastPart = transcript.messages.slice(-keepCount);

    this.logger.debug(
      `Split for second stage: ${firstPart.length} messages (to compress), ${lastPart.length} messages (keep)`
    );

    // 全面压缩前面消息
    const compressedFirst = await this.compressMessages(
      firstPart,
      this.config.secondStage.strategy
    );

    // 合并：压缩后的前面 + 保留的末尾
    const compressedTranscript: Transcript = {
      messages: [...compressedFirst, ...lastPart],
      metadata: transcript.metadata,
    };

    // 统计压缩后 token 数
    const compressedTokens = this.countTranscriptTokens(compressedTranscript);
    const compressionRatio = originalTokens > 0 ? compressedTokens / originalTokens : 1;

    // 提取指针（合并历史和新的指针）
    const allPointers = [
      ...compressedIndex.compressionHistory.flatMap(entry => entry.pointers),
      ...this.extractPointers(firstPart),
    ];

    // 生成摘要（基于压缩索引和当前内容）
    const summary = this.generateSummary(firstPart, 'second', compressedIndex);

    this.logger.success(
      `Second-stage compression complete: ${originalTokens} → ${compressedTokens} tokens (${(
        compressionRatio * 100
      ).toFixed(2)}%)`
    );

    return {
      transcript: compressedTranscript,
      summary,
      pointers: allPointers,
      originalTokens,
      compressedTokens,
      compressionRatio,
      stage: 'second',
    };
  }

  /**
   * 压缩消息列表
   * @param messages 消息列表
   * @param strategy 压缩策略
   * @returns 压缩后的消息列表
   */
  private async compressMessages(
    messages: TranscriptMessage[],
    strategy: 'selective' | 'comprehensive'
  ): Promise<TranscriptMessage[]> {
    return messages.map(message => this.compressMessage(message, strategy));
  }

  /**
   * 压缩单条消息
   * @param message 消息
   * @param strategy 压缩策略
   * @returns 压缩后的消息
   */
  private compressMessage(
    message: TranscriptMessage,
    strategy: 'selective' | 'comprehensive'
  ): TranscriptMessage {
    let content = message.content;

    // 分析内容
    const analysis = ContentAnalyzer.analyze(content);

    // 根据策略进行压缩
    if (strategy === 'selective') {
      // 选择性压缩：清理大文件和网络内容
      if (analysis.hasFileContent) {
        content = ContentAnalyzer.clearAllFileContent(content);
      }
      if (analysis.hasWebContent) {
        content = ContentAnalyzer.clearAllWebContent(content);
      }
    } else if (strategy === 'comprehensive') {
      // 全面压缩：清理所有敏感内容并总结
      content = ContentAnalyzer.clearAllSensitiveContent(content);

      // 总结内容（保留关键信息）
      if (content.length > 1000) {
        content = ContentAnalyzer.summarize(content, 500);
      }
    }

    return {
      ...message,
      content,
    };
  }

  /**
   * 清理敏感内容
   * @param content 内容
   * @param analysis 内容分析结果
   * @returns 清理后的内容
   */
  private clearSensitiveContent(
    content: string,
    analysis: ContentAnalysis
  ): string {
    if (analysis.hasFileContent) {
      content = ContentAnalyzer.clearAllFileContent(content);
    }
    if (analysis.hasWebContent) {
      content = ContentAnalyzer.clearAllWebContent(content);
    }
    return content;
  }

  /**
   * 总结内容
   * * @param content 内容
   * @param analysis 内容分析结果
   * @returns 总结后的内容
   */
  private summarizeContent(
    content: string,
    analysis: ContentAnalysis
  ): string {
    // 提取操作流程
    const actions = ContentAnalyzer.extractActionFlow(content);

    if (actions.length > 0) {
      return `Key actions:\n${actions.slice(0, 5).join('\n')}\n\n...`;
    }

    // 默认总结
    return ContentAnalyzer.summarize(content, 500);
  }

  /**
   * 提取指针
   * @param messages 消息列表
   * @returns 指针列表
   */
  private extractPointers(messages: TranscriptMessage[]): string[] {
    const pointers: string[] = [];

    messages.forEach(message => {
      const content = message.content;
      const analysis = ContentAnalyzer.analyze(content);

      // 添加文件指针
      if (analysis.hasFileContent) {
        analysis.filePath.forEach(path => {
          const pointer = `[File: ${path}]`;
          if (!pointers.includes(pointer)) {
            pointers.push(pointer);
          }
        });
      }

      // 添加网络指针
      if (analysis.hasWebContent) {
        analysis.urls.forEach(url => {
          const pointer = `[Web: ${url}]`;
          if (!pointers.includes(pointer)) {
            pointers.push(pointer);
          }
        });
      }
    });

    return pointers;
  }

  /**
   * 生成摘要
   * @param messages 消息列表
   * @param stage 压缩阶段
   * @param compressedIndex 可选的压缩索引
   * @returns 摘要字符串
   */
  private generateSummary(
    messages: TranscriptMessage[],
    stage: 'first' | 'second',
    compressedIndex?: CompressedIndex
  ): string {
    const timestamp = new Date().toISOString();
    const messageCount = messages.length;

    let summary = `## Compression Summary\n\n`;
    summary += `- Stage: ${stage}\n`;
    summary += `- Timestamp: ${timestamp}\n`;
    summary += `- Messages processed: ${messageCount}\n`;

    // 添加历史压缩摘要（如果是第二阶段）
    if (stage === 'second' && compressedIndex) {
      const historyEntries = compressedIndex.compressionHistory;
      summary += `- Previous compressions: ${historyEntries.length}\n\n`;

      // 添加历史摘要
      summary += `### Previous Compressions\n\n`;
      historyEntries.slice(-3).forEach((entry, index) => {
        summary += `${index + 1}. ${entry.stage}-stage (${entry.timestamp})\n`;
        summary += `   ${entry.summary.substring(0, 100)}...\n\n`;
      });
    }

    // 添加关键操作
    const allContent = messages.map(m => m.content).join('\n');
    const actions = ContentAnalyzer.extractActionFlow(allContent);

    if (actions.length > 0) {
      summary += `### Key Actions\n\n`;
      actions.slice(0, 5).forEach(action => {
        summary += `- ${action}\n`;
      });
      if (actions.length > 5) {
        summary += `- ... and ${actions.length - 5} more\n`;
      }
    }

    return summary;
  }

  /**
   * 统计 transcript 的 token 数
   * @param transcript transcript
   * @returns token 数
   */
  private countTranscriptTokens(transcript: Transcript): number {
    const allContent = transcript.messages
      .map(m => m.content)
      .join('\n');
    return TokenCounter.countTokens(allContent);
  }

  /**
   * 从内容解析 transcript
   * @param content 内容字符串
   * @returns transcript 对象
   */
  parseTranscript(content: string): Transcript {
    try {
      // 尝试解析为 JSON
      const parsed = JSON.parse(content);
      return parsed as Transcript;
    } catch {
      // 如果不是 JSON，将整个内容作为一条用户消息
      return {
        messages: [
          {
            role: 'user',
            content,
          },
        ],
      };
    }
  }

  /**
   * 将 transcript 转换为内容字符串
   * @param transcript transcript
   * @returns 内容字符串
   */
  serializeTranscript(transcript: Transcript): string {
    return transcript.messages
      .map(msg => `${msg.role}: ${msg.content}`)
      .join('\n');
  }

  /**
   * 检查是否需要第二阶段压缩
   * @param compressedResult 第一阶段压缩结果
   * @param contextLimit 上下文限制（token 数）
   * @returns 是否需要第二阶段压缩
   */
  needsSecondStage(
    compressedResult: CompressedResult,
    contextLimit: number = 200000
  ): boolean {
    const usedPercentage =
      (compressedResult.compressedTokens / contextLimit) * 100;
    return usedPercentage >= this.config.secondStageThreshold;
  }

  /**
   * 获取配置
   * @returns 压缩配置
   */
  getConfig(): CompressionConfig {
    return { ...this.config };
  }

  /**
   * 更新配置
   * @param config 新的配置
   */
  updateConfig(config: Partial<CompressionConfig>): void {
    this.config = { ...this.config, ...config };
  }
}
