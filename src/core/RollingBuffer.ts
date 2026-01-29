/**
 * 消息接口
 */
export interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp?: string;
}

/**
 * 滚动缓冲区配置
 */
export interface RollingBufferConfig {
  maxSize: number; // 最大消息数量
  keepRecent: number; // 保留最近消息数量
  pruneThreshold: number; // 修剪阈值（消息数量）
}

/**
 * 滚动缓冲区
 * 管理最近的消息内容
 */
export class RollingBuffer {
  private buffer: Message[];
  private maxSize: number;
  private keepRecent: number;
  private pruneThreshold: number;

  /**
   * 构造函数
   * @param config 缓冲区配置
   */
  constructor(config: RollingBufferConfig) {
    this.buffer = [];
    this.maxSize = config.maxSize;
    this.keepRecent = Math.min(config.keepRecent, config.maxSize);
    this.pruneThreshold = Math.min(config.pruneThreshold, config.maxSize);
  }

  /**
   * 添加消息
   * @param message 消息
   */
  add(message: Message): void {
    // 添加时间戳
    if (!message.timestamp) {
      message.timestamp = new Date().toISOString();
    }

    // 添加消息
    this.buffer.push(message);

    // 检查是否需要修剪
    if (this.buffer.length > this.pruneThreshold) {
      this.prune();
    }
  }

  /**
   * 批量添加消息
   * @param messages 消息数组
   */
  addAll(messages: Message[]): void {
    messages.forEach(msg => this.add(msg));
  }

  /**
   * 修剪缓冲区
   * 保留最近的消息
   */
  private prune(): void {
    if (this.buffer.length <= this.maxSize) {
      return;
    }

    // 保留最近的消息
    const startIndex = Math.max(0, this.buffer.length - this.keepRecent);
    this.buffer = this.buffer.slice(startIndex);
  }

  /**
   * 获取所有消息
   * @returns 消息数组
   */
  getAll(): Message[] {
    return [...this.buffer];
  }

  /**
   * 获取指定范围的消息
   * @param start 起始索引
   * @param end 结束索引（不包含）
   * @returns 消息数组
   */
  getRange(start: number, end: number): Message[] {
    return this.buffer.slice(start, end);
  }

  /**
   * 获取最近的消息
   * @param count 消息数量
   * @returns 消息数组
   */
  getRecent(count: number): Message[] {
    const startIndex = Math.max(0, this.buffer.length - count);
    return this.buffer.slice(startIndex);
  }

  /**
   * 获取消息数量
   * @returns 消息数量
   */
  size(): number {
    return this.buffer.length;
  }

  /**
   * 检查是否为空
   * @returns 是否为空
   */
  isEmpty(): boolean {
    return this.buffer.length === 0;
  }

  /**
   * 清空缓冲区
   */
  clear(): void {
    this.buffer = [];
  }

  /**
   * 格式化为字符串
   * @param includeTimestamp 是否包含时间戳
   * @returns 格式化后的字符串
   */
  toString(includeTimestamp: boolean = false): string {
    return this.buffer
      .map(msg => {
        let str = `${msg.role}: ${msg.content}`;
        if (includeTimestamp && msg.timestamp) {
          str = `[${msg.timestamp}] ${str}`;
        }
        return str;
      })
      .join('\n');
  }

  /**
   * 转换为 JSON
   * @returns JSON 字符串
   */
  toJSON(): string {
    return JSON.stringify(this.buffer, null, 2);
  }

  /**
   * 从 JSON 加载
   * @param json JSON 字符串
   * @returns 滚动缓冲区
   */
  static fromJSON(json: string): RollingBuffer {
    const messages = JSON.parse(json) as Message[];
    const buffer = new RollingBuffer({
      maxSize: 1000,
      keepRecent: 100,
      pruneThreshold: 800,
    });
    buffer.addAll(messages);
    return buffer;
  }

  /**
   * 分割缓冲区
   * 根据比例分割为两部分
   * @param splitRatio 分割比例（前部分占比，0-1）
   * @returns [前部分, 后部分]
   */
  split(splitRatio: number): [RollingBuffer, RollingBuffer] {
    const splitRatioClamped = Math.max(0, Math.min(1, splitRatio));
    const splitIndex = Math.floor(this.buffer.length * splitRatioClamped);

    const firstPart = new RollingBuffer({
      maxSize: this.maxSize,
      keepRecent: this.keepRecent,
      pruneThreshold: this.pruneThreshold,
    });

    const secondPart = new RollingBuffer({
      maxSize: this.maxSize,
      keepRecent: this.keepRecent,
      pruneThreshold: this.pruneThreshold,
    });

    this.buffer.slice(0, splitIndex).forEach(msg => firstPart.add(msg));
    this.buffer.slice(splitIndex).forEach(msg => secondPart.add(msg));

    return [firstPart, secondPart];
  }

  /**
   * 合并分割后的缓冲区
   * @param firstPart 第一部分
   * @param secondPart 第二部分
   * @returns 合并后的缓冲区
   */
  static merge(
    firstPart: RollingBuffer,
    secondPart: RollingBuffer
  ): RollingBuffer {
    const merged = new RollingBuffer({
      maxSize: Math.max(firstPart.maxSize, secondPart.maxSize),
      keepRecent: Math.max(firstPart.keepRecent, secondPart.keepRecent),
      pruneThreshold: Math.max(
        firstPart.pruneThreshold,
        secondPart.pruneThreshold
      ),
    });

    merged.addAll(firstPart.getAll());
    merged.addAll(secondPart.getAll());

    return merged;
  }

  /**
   * 过滤消息
   * @param predicate 过滤函数
   * @returns 过滤后的缓冲区
   */
  filter(predicate: (message: Message) => boolean): RollingBuffer {
    const filtered = new RollingBuffer({
      maxSize: this.maxSize,
      keepRecent: this.keepRecent,
      pruneThreshold: this.pruneThreshold,
    });

    this.buffer.filter(predicate).forEach(msg => filtered.add(msg));

    return filtered;
  }

  /**
   * 映射消息
   * @param mapper 映射函数
   * @returns 映射后的缓冲区
   */
  map(mapper: (message: Message) => Message): RollingBuffer {
    const mapped = new RollingBuffer({
      maxSize: this.maxSize,
      keepRecent: this.keepRecent,
      pruneThreshold: this.pruneThreshold,
    });

    this.buffer.map(mapper).forEach(msg => mapped.add(msg));

    return mapped;
  }
}
