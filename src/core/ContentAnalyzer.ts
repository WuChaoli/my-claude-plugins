/**
 * 内容分析结果
 */
export interface ContentAnalysis {
  hasFileContent: boolean;
  hasWebContent: boolean;
  filePath: string[]; // 匹配到的文件路径
  urls: string[]; // 匹配到的 URL
  hasCodeBlocks: boolean;
  codeBlocks: CodeBlock[]; // 代码块
}

/**
 * 代码块信息
 */
export interface CodeBlock {
  language?: string;
  startLine: number;
  endLine: number;
}

/**
 * 文件匹配结果
 */
export interface FileMatch {
  path: string;
  line: number;
  context: string;
}

/**
 * URL 匹配结果
 */
export interface UrlMatch {
  url: string;
  line: number;
  context: string;
}

/**
 * 内容分析器
 * 识别文件内容、网络内容、代码块等
 */
export class ContentAnalyzer {
  /**
   * 文件路径匹配模式
   */
  private static readonly FILE_PATTERNS = [
    /file_path[:\s]*["']?([^"'\n]+)["']?/gi,
    /path[:\s]*["']?([^"'\n]+)["']?/gi,
    /at\s+([a-zA-Z0-9_\/\.\-]+\.(ts|js|py|java|go|rs|cpp|c|h|cs|swift|kt|rb|php|sh|yaml|yml|json|xml|md|txt|html|css|scss|less|sql))/gi,
  ];

  /**
   * URL 匹配模式
   */
  private static readonly URL_PATTERNS = [
    /https?:\/\/[^\s<>"{}|\\^`\[\]]+/gi,
    /www\.[^\s<>"{}|\\^`\[\]]+/gi,
    /ftp:\/\/[^\s<>"{}|\\^`\[\]]+/gi,
  ];

  /**
   * 代码块匹配模式
   */
  private static readonly CODE_BLOCK_PATTERN = /```(\w+)?\n([\s\S]*?)```/g;

  /**
   * 分析内容
   * @param content 文本内容
   * @returns 内容分析结果
   */
  static analyze(content: string): ContentAnalysis {
    const lines = content.split('\n');

    return {
      hasFileContent: this.hasFileContent(content),
      hasWebContent: this.hasWebContent(content),
      filePath: this.extractFilePaths(content).map(m => m.path),
      urls: this.extractUrls(content).map(u => u.url),
      hasCodeBlocks: this.hasCodeBlocks(content),
      codeBlocks: this.extractCodeBlocks(content),
    };
  }

  /**
   * 检查是否包含文件内容
   * @param content 文本内容
   * @returns 是否包含文件内容
   */
  static hasFileContent(content: string): boolean {
    return this.FILE_PATTERNS.some(pattern => pattern.test(content));
  }

  /**
   * 检查是否包含网络内容
   * @param content 文本内容
   * @returns 是否包含网络内容
   */
  static hasWebContent(content: string): boolean {
    return this.URL_PATTERNS.some(pattern => pattern.test(content));
  }

  /**
   * 检查是否包含代码块
   * @param content 文本内容
   * @returns 是否包含代码块
   */
  static hasCodeBlocks(content: string): boolean {
    return this.CODE_BLOCK_PATTERN.test(content);
  }

  /**
   * 提取文件路径
   * @param content 文本内容
   * @returns 文件匹配结果数组
   */
  static extractFilePaths(content: string): FileMatch[] {
    const matches: FileMatch[] = [];
    const lines = content.split('\n');

    this.FILE_PATTERNS.forEach(pattern => {
      let match;
      const linesCopy = [...lines]; // 复制以避免正则重置问题

      linesCopy.forEach((line, index) => {
        pattern.lastIndex = 0; // 重置正则
        while ((match = pattern.exec(line)) !== null) {
          matches.push({
            path: match[1] || match[0],
            line: index + 1,
            context: line.trim(),
          });
        }
      });
    });

    return matches;
  }

  /**
   * 提取 URL
   * @param content 文本内容
   * @returns URL 匹配结果数组
   */
  static extractUrls(content: string): UrlMatch[] {
    const matches: UrlMatch[] = [];
    const lines = content.split('\n');

    this.URL_PATTERNS.forEach(pattern => {
      let match;

      lines.forEach((line, index) => {
        pattern.lastIndex = 0; // 重置正则
        while ((match = pattern.exec(line)) !== null) {
          matches.push({
            url: match[0],
            line: index + 1,
            context: line.trim(),
          });
        }
      });
    });

    return matches;
  }

  /**
   * 提取代码块
   * @param content 文本内容
   * @returns 代码块数组
   */
  static extractCodeBlocks(content: string): CodeBlock[] {
    const codeBlocks: CodeBlock[] = [];
    const lines = content.split('\n');
    let match;
    let startLine = 0;
    let counter = 0;

    this.CODE_BLOCK_PATTERN.lastIndex = 0;
    while ((match = this.CODE_BLOCK_PATTERN.exec(content)) !== null) {
      // 计算开始行
      const beforeMatch = content.substring(0, match.index);
      startLine = beforeMatch.split('\n').length;

      // 计算结束行
      const blockContent = match[2];
      const blockLines = blockContent.split('\n').length;

      codeBlocks.push({
        language: match[1],
        startLine: startLine,
        endLine: startLine + blockLines,
      });
    }

    return codeBlocks;
  }

  /**
   * 清理文件内容
   * 将文件内容替换为指针
   * @param content 文本内容
   * @param filePath 文件路径
   * @returns 清理后的内容
   */
  static clearFileContent(content: string, filePath: string): string {
    // 替换 file_path 模式
    content = content.replace(
      /file_path[:\s]*["']?([^"'\n]+)["']?/gi,
      (match, p1) => {
        return p1 === filePath ? `[File: ${filePath}]` : match;
      }
    );

    // 替换路径匹配
    content = content.replace(
      /at\s+([a-zA-Z0-9_\/\.\-]+\.(ts|js|py|java|go|rs|cpp|c|h|cs|swift|kt|rb|php|sh|yaml|yml|json|xml|md|txt|html|css|scss|less|sql))/gi,
      (match) => {
        return match.includes(filePath) ? `[File: ${filePath}]` : match;
      }
    );

    return content;
  }

  /**
   * 清理网络内容
   * 将 URL 替换为指针
   * @param content 文本内容
   * @param url URL
   * @returns 清理后的内容
   */
  static clearWebContent(content: string, url: string): string {
    this.URL_PATTERNS.forEach(pattern => {
      content = content.replace(pattern, (match) => {
        return match === url ? `[Web: ${url}]` : match;
      });
    });
    return content;
  }

  /**
   * 清理所有文件内容
   * @param content 文本内容
   * @returns 清理后的内容
   */
  static clearAllFileContent(content: string): string {
    const filePaths = this.extractFilePaths(content);

    filePaths.forEach(({ path }) => {
      content = this.clearFileContent(content, path);
    });

    return content;
  }

  /**
   * 清理所有网络内容
   * @param content 文本内容
   * @returns 清理后的内容
   */
  static clearAllWebContent(content: string): string {
    const urls = this.extractUrls(content);

    urls.forEach(({ url }) => {
      content = this.clearWebContent(content, url);
    });

    return content;
  }

  /**
   * 清理所有代码块
   * @param content 文本内容
   * @returns 清理后的内容
   */
  static clearAllCodeBlocks(content: string): string {
    return content.replace(this.CODE_BLOCK_PATTERN, '[Code block removed]');
  }

  /**
   * 清理所有敏感内容
   * @param content 文本内容
   * @returns 清理后的内容
   */
  static clearAllSensitiveContent(content: string): string {
    content = this.clearAllFileContent(content);
    content = this.clearAllWebContent(content);
    return content;
  }

  /**
   * 总结内容
   * 提取关键信息，生成摘要
   * @param content 文本内容
   * @param maxLength 最大长度
   * @returns 摘要
   */
  static summarize(content: string, maxLength: number = 500): string {
    if (!content || content.length <= maxLength) {
      return content;
    }

    // 移除空白和重复的空行
    const cleaned = content.replace(/\n{3,}/g, '\n\n').trim();

    // 如果仍然太长，取开头和结尾
    if (cleaned.length > maxLength) {
      const halfLength = Math.floor(maxLength / 2);
      const start = cleaned.substring(0, halfLength);
      const end = cleaned.substring(cleaned.length - halfLength);
      return `${start}\n\n... [content truncated] ...\n\n${end}`;
    }

    return cleaned;
  }

  /**
   * 提取操作流程
   * 从内容中提取关键操作步骤
   * @param content 文本内容
   * @returns 操作步骤列表
   */
  static extractActionFlow(content: string): string[] {
    const lines = content.split('\n');
    const actions: string[] = [];

    // 匹配常见操作关键词
    const actionKeywords = [
      'read', 'write', 'create', 'delete', 'update',
      '读取', '写入', '创建', '删除', '更新',
      'execute', 'run', 'call', 'invoke',
      '执行', '运行', '调用',
      'install', 'build', 'test', 'deploy',
      '安装', '构建', '测试', '部署',
    ];

    lines.forEach(line => {
      const lowerLine = line.toLowerCase().trim();

      // 检查是否包含操作关键词
      if (actionKeywords.some(keyword => lowerLine.includes(keyword))) {
        actions.push(line.trim());
      }
    });

    return actions;
  }
}
