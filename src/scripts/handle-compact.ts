import * as path from 'path';
import * as crypto from 'crypto';
import {
  ContextMonitor,
  ContextUsage,
} from '../core/ContextMonitor';
import {
  ContextCompressor,
  Transcript,
  CompressedResult,
} from '../core/ContextCompressor';
import { MemoryManager } from '../core/MemoryManager';
import { CompressedIndexManager, CompressedIndex } from '../core/CompressedIndex';
import { FileUtils } from '../utils/fileUtils';
import { PathUtils } from '../utils/utils';
import { Logger } from '../utils/logger';

/**
 * handle-compact 主函数
 * PreCompact hook 处理逻辑（核心压缩流程）
 */
export async function main(): Promise<void> {
  const logger = Logger.getInstance('HandleCompact');

  try {
    // 获取环境变量
    const pluginRoot = process.env.CLAUDE_PLUGIN_ROOT;
    const projectRoot = process.env.CLAUDE_PROJECT_ROOT || process.cwd();
    const transcriptPath = process.env.CLAUDE_TRANSCRIPT_PATH;

    if (!pluginRoot) {
      logger.error('CLAUDE_PLUGIN_ROOT environment variable not found');
      process.exit(1);
    }

    if (!transcriptPath) {
      logger.error('CLAUDE_TRANSCRIPT_PATH environment variable not found');
      process.exit(1);
    }

    logger.info(`Project root: ${projectRoot}`);
    logger.info(`Plugin root: ${pluginRoot}`);
    logger.info(`Transcript path: ${transcriptPath}`);

    // 初始化管理器
    const contextMonitor = new ContextMonitor(60, 128000, 200000);
    const contextCompressor = new ContextCompressor();
    const memoryManager = new MemoryManager(projectRoot);
    const indexManager = new CompressedIndexManager();

    // 配置路径
    const autoMemoryDir = path.join(projectRoot, '.claude', 'auto-memory');
    const archiveDir = path.join(projectRoot, '.claude', 'archived');
    const tmpFilePath = path.join(autoMemoryDir, '.tmp');
    const tmpIndexPath = path.join(autoMemoryDir, '.tmp.index');

    // 1. 检查上下文是否需要压缩
    logger.info('Checking context usage...');
    const usage = await contextMonitor.getContextUsage(transcriptPath);

    logger.info(ContextMonitor.formatUsage(usage));

    if (!usage.thresholdReached) {
      logger.info('Context usage below threshold, no compression needed');
      return;
    }

    logger.info('Threshold reached, starting compression...');

    // 2. 读取当前完整上下文
    logger.info('Reading current transcript...');
    const transcriptContent = await FileUtils.readFile(transcriptPath);

    // 解析 transcript
    const transcript: Transcript = {
      messages: parseTranscriptMessages(transcriptContent),
      metadata: {
        timestamp: new Date().toISOString(),
      },
    };

    logger.info(
      `Parsed ${transcript.messages.length} messages from transcript`
    );

    // 3. 将完整上下文保存到归档
    await FileUtils.ensureDir(archiveDir);
    const archivedPath = await memoryManager.archiveOriginalContent(
      transcriptContent,
      archiveDir
    );

    // 4. 生成 Session ID
    const sessionId = crypto.randomBytes(16).toString('hex');

    // 5. 第一阶段压缩
    logger.info('Starting first-stage compression...');
    const firstStageResult = await contextCompressor.firstStageCompress(
      transcript,
      sessionId
    );

    logger.info(
      `First-stage result: ${firstStageResult.originalTokens} → ${firstStageResult.compressedTokens} tokens`
    );

    // 6. 检查是否需要第二阶段压缩
    let finalResult: CompressedResult = firstStageResult;

    if (contextCompressor.needsSecondStage(firstStageResult, 200000)) {
      logger.info('First-stage compression still above threshold, starting second-stage...');

      // 创建或加载压缩索引
      let compressedIndex: CompressedIndex;

      const existingIndex = await indexManager.load(tmpIndexPath);
      if (existingIndex) {
        logger.info('Loaded existing compressed index');
        compressedIndex = existingIndex;
      } else {
        logger.info('Creating new compressed index');
        compressedIndex = indexManager.create(
          sessionId,
          archivedPath,
          tmpFilePath,
          tmpIndexPath
        );
      }

      // 第二阶段压缩
      const secondStageResult = await contextCompressor.secondStageCompress(
        compressedIndex,
        finalResult.transcript
      );

      logger.info(
        `Second-stage result: ${secondStageResult.originalTokens} → ${secondStageResult.compressedTokens} tokens`
      );

      // 更新压缩索引
      const secondEntry = indexManager.createEntry(
        'second',
        [0, transcript.messages.length],
        secondStageResult.summary,
        secondStageResult.pointers,
        secondStageResult.originalTokens,
        secondStageResult.compressedTokens
      );

      indexManager.addEntry(compressedIndex, secondEntry);

      // 保存索引
      await indexManager.save(tmpIndexPath, compressedIndex);

      finalResult = secondStageResult;
    } else {
      logger.info('First-stage compression below threshold, using result');
    }

    // 7. 创建或更新压缩索引（添加第一阶段条目）
    const compressedIndex = await indexManager.load(tmpIndexPath);
    if (compressedIndex) {
      // 更新现有索引
      const firstEntry = indexManager.createEntry(
        'first',
        [0, transcript.messages.length],
        firstStageResult.summary,
        firstStageResult.pointers,
        firstStageResult.originalTokens,
        firstStageResult.compressedTokens
      );

      indexManager.addEntry(compressedIndex, firstEntry);
      await indexManager.save(tmpIndexPath, compressedIndex);
    } else {
      // 创建新索引
      const newIndex = indexManager.create(
        sessionId,
        archivedPath,
        tmpFilePath,
        tmpIndexPath
      );

      const firstEntry = indexManager.createEntry(
        'first',
        [0, transcript.messages.length],
        firstStageResult.summary,
        firstStageResult.pointers,
        firstStageResult.originalTokens,
        firstStageResult.compressedTokens
      );

      indexManager.addEntry(newIndex, firstEntry);
      await indexManager.save(tmpIndexPath, newIndex);
    }

    // 8. 覆盖 .tmp 为压缩后的内容
    const compressedContent = serializeTranscript(finalResult.transcript);
    await memoryManager.saveContent(compressedContent);

    // 9. 输出系统消息（压缩摘要）
    const systemMessage = [
      `[Context Compressed]`,
      `Stage: ${finalResult.stage}`,
      `Original tokens: ${finalResult.originalTokens.toLocaleString()}`,
      `Compressed tokens: ${finalResult.compressedTokens.toLocaleString()}`,
      `Compression ratio: ${(finalResult.compressionRatio * 100).toFixed(2)}%`,
      ``,
      `Summary:`,
      finalResult.summary,
    ].join('\n');

    console.error(`<system_message>${systemMessage}</system_message>`);

    // 10. 输出统计信息
    const memoryStats = await memoryManager.getStats();
    const indexStats = await indexManager.load(tmpIndexPath);

    logger.info('Memory Statistics:');
    logger.info(`Path: ${memoryStats.path}`);
    logger.info(`Exists: ${memoryStats.exists}, Tokens: ${memoryStats.tokens}, Size: ${memoryStats.size} bytes`);

    if (indexStats) {
      logger.info('Index Statistics:');
      logger.info(indexManager.getStatisticsSummary(indexStats));
    }

    logger.success('Handle-compact hook completed successfully');
  } catch (error) {
    logger.error('Handle-compact hook failed', error);
    process.exit(1);
  }
}

/**
 * 解析 transcript 消息
 * @param content 内容
 * @returns 消息列表
 */
function parseTranscriptMessages(content: string): any[] {
  try {
    // 尝试解析为 JSON（JSONL 格式）
    const lines = content.trim().split('\n');
    const messages: any[] = [];

    for (const line of lines) {
      if (!line.trim()) continue;

      try {
        const parsed = JSON.parse(line);
        messages.push(parsed);
      } catch {
        // 如果不是有效的 JSON 行，作为用户消息处理
        messages.push({
          role: 'user',
          content: line,
        });
      }
    }

    return messages;
  } catch {
    // 如果解析失败，将整个内容作为一条用户消息
    return [
      {
        role: 'user',
        content,
      },
    ];
  }
}

/**
 * 序列化 transcript
 * @param transcript transcript
 * @returns 序列化后的内容
 */
function serializeTranscript(transcript: Transcript): string {
  return transcript.messages
    .map((msg: any) => {
      // 如果是简单的消息对象
      if (msg.role && msg.content) {
        return `${msg.role}: ${msg.content}`;
      }
      // 如果是 JSON 格式
      return JSON.stringify(msg);
    })
    .join('\n');
}

// 如果直接运行此脚本
if (require.main === module) {
  main().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}
