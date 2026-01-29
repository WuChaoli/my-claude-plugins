/**
 * 日志工具类
 * 提供统一的日志输出接口
 */
export class Logger {
  private static instance: Logger;
  private prefix: string;

;

  /**
   * 私有构造函数（单例模式）
   * @param prefix 日志前缀
   */
  private constructor(prefix: string = 'ClaudeMemory') {
    this.prefix = prefix;
  }

  /**
   * 获取单例实例
   * @param prefix 日志前缀（仅在首次调用时有效）
   * @returns Logger 实例
   */
  static getInstance(prefix?: string): Logger {
    if (!Logger.instance) {
      Logger.instance = new Logger(prefix);
    }
    return Logger.instance;
  }

  /**
   * 设置日志前缀
   * @param prefix 前缀字符串
   */
  setPrefix(prefix: string): void {
    this.prefix = prefix;
  }

  /**
   * 格式化日志消息
   * @param level 日志级别
   * @param message 消息内容
   * @returns 格式化后的消息
   */
  private format(level: string, message: string): string {
    const timestamp = new Date().toISOString();
    return `[${timestamp}] [${this.prefix}] [${level}] ${message}`;
  }

  /**
   * 输出信息日志（标准输出）
   * @param message 消息内容
   */
  info(message: string): void {
    const formatted = this.format('INFO', message);
    console.log(formatted);
  }

  /**
   * 输出警告日志（标准错误输出）
   * @param message 消息内容
   */
  warn(message: string): void {
    const formatted = this.format('WARN', message);
    console.error(formatted);
  }

  /**
   * 输出错误日志（标准错误输出）
   * @param message 消息内容
   * @param error 可选的错误对象
   */
  error(message: string, error?: any): void {
    const formatted = this.format('ERROR', message);
    console.error(formatted);
    if (error) {
      console.error(error);
    }
  }

  /**
   * 输出调试日志（标准错误输出）
   * @param message 消息内容
   */
  debug(message: string): void {
    const formatted = this.format('DEBUG', message);
    console.error(formatted);
  }

  /**
   * 输出成功日志（标准输出）
   * @param message 消息内容
   */
  success(message: string): void {
    const formatted = this.format('SUCCESS', message);
    console.log(formatted);
  }

  /**
   * Hook 专用日志输出到 stderr
   * Hook 的输出需要通过 stderr 才能被正确捕获
   * @param message 消息内容
   */
  hook(message: string): void {
    const formatted = this.format('HOOK', message);
    console.error(formatted);
  }

  /**
   * 输出系统消息（通过 stderr，用于 Hook 输出）
   * @param message 消息内容
   */
  systemMessage(message: string): void {
    console.error(`<system_message>${message}</system_message>`);
  }
}

/**
 * 默认日志实例
 */
export const logger = Logger.getInstance();
