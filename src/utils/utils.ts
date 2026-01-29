import * as path from 'path';
import * as os from 'os';

/**
 * 路径工具类
 * 提供路径处理、拼接、解析等功能
 */
export class PathUtils {
  /**
   * 拼接路径片段
   * @param segments 路径片段
   * @returns 拼接后的路径
   */
  static join(...segments: string[]): string {
    return path.join(...segments);
  }

  /**
   * 解析路径为绝对路径
   * @param filePath 文件路径
   * @returns 绝对路径
   */
  static resolve(...segments: string[]): string {
    return path.resolve(...segments);
  }

  /**
   * 获取文件目录名
   * @param filePath 文件路径
   * @returns 目录路径
   */
  static dirname(filePath: string): string {
    return path.dirname(filePath);
  }

  /**
   * 获取文件名（不含扩展名）
   * @param filePath 文件路径
   * @returns 文件名
   */
  static basename(filePath: string): string {
    return path.basename(filePath);
  }

  /**
   * 获取文件扩展名
   * @param filePath 文件路径
   * @returns 扩展名（包含点号）
   */
  static extname(filePath: string): string {
    return path.extname(filePath);
  }

  /**
   * 检查路径是否为绝对路径
   * @param filePath 文件路径
   * @returns 是否为绝对路径
   */
  static isAbsolute(filePath: string): boolean {
    return path.isAbsolute(filePath);
  }

  /**
   * 规范化路径（去除 . 和 .. 等）
   * @param filePath 文件路径
   * @returns 规范化后的路径
   */
  static normalize(filePath: string): string {
    return path.normalize(filePath);
  }

  /**
   * 获取相对路径
   * @param from 起始路径
   * @param to 目标路径
   * @returns 相对路径
   */
  static relative(from: string, to: string): string {
    return path.relative(from, to);
  }

  /**
   * 解析路径对象
   * @param filePath 文件路径
   * @returns 路径解析结果
   */
  static parse(filePath: string): path.ParsedPath {
    return path.parse(filePath);
  }

  /**
   * 格式化路径对象
   * @param pathObject 路径对象
   * @returns 格式化后的路径字符串
   */
  static format(pathObject: path.ParsedPath): string {
    return path.format(pathObject);
  }

  /**
   * 获取用户主目录
   * @returns 用户主目录路径
   */
  static home(): string {
    return os.homedir();
  }

  /**
   * 获取当前工作目录
   * @returns 当前工作目录路径
   */
  static cwd(): string {
    return process.cwd();
  }

  /**
   * 获取临时目录
   * @returns 系统临时目录路径
   */
  static tmp(): string {
    return os.tmpdir();
  }

  /**
   * 解析项目根目录
   * 根据当前工作目录向上查找，直到找到包含 .claude 目录的目录
   * @returns 项目根目录路径
   */
  static findProjectRoot(): string {
    let currentDir = this.cwd();

    while (currentDir !== '/' && currentDir !== this.dirname(currentDir)) {
      const claudeDir = this.join(currentDir, '.claude');
      if (require('fs').existsSync(claudeDir)) {
        return currentDir;
      }
      currentDir = this.dirname(currentDir);
    }

    // 如果未找到，返回当前工作目录
    return this.cwd();
  }

  /**
   * 解析 Claude 相关路径
   * @param relativePath 相对路径
   * @returns 完整路径
   */
  static claudePath(relativePath: string): string {
    const projectRoot = this.findProjectRoot();
    return this.join(projectRoot, relativePath);
  }

  /**
   * 确保路径存在（创建目录）
   * @param filePath 文件路径
   * @returns Promise<void>
   */
  static async ensureExists(filePath: string): Promise<void> {
    const fs = require('fs/promises');
    const dir = this.dirname(filePath);
    await fs.mkdir(dir, { recursive: true });
  }

  /**
   * 生成时间戳文件名
   * @param prefix 前缀
   * @param extension 扩展名
   * @returns 时间戳文件名
   */
  static timestampFilename(prefix: string, extension: string = ''): string {
    const timestamp = Date.now();
    const ext = extension.startsWith('.') ? extension : `.${extension}`;
    return `${prefix}-${timestamp}${ext}`;
  }

  /**
   * 安全的路径拼接（防止路径遍历攻击）
   * @param base 基础路径
   * @param relative 相对路径
   * @returns 拼接后的安全路径
   */
  static safeJoin(base: string, relative: string): string {
    const resolved = path.resolve(base, relative);
    if (!resolved.startsWith(path.resolve(base))) {
      throw new Error('Path traversal detected');
    }
    return resolved;
  }
}
