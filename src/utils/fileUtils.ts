import * as fs from 'fs/promises';
import * as path from 'path';

/**
 * 文件工具类
 * 提供文件读写、目录操作等通用功能
 */
export class FileUtils {
  /**
   * 读取文件内容
   * @param filePath 文件路径
   * @returns 文件内容（字符串）
   * @throws 文件不存在或读取失败时抛出错误
   */
  static async readFile(filePath: string): Promise<string> {
    try {
      return await fs.readFile(filePath, 'utf-8');
    } catch (error) {
      throw new Error(`Failed to read file ${filePath}: ${error}`);
    }
  }

  /**
   * 写入文件内容
   * @param filePath 文件路径
   * @param content 要写入的内容
   * @returns Promise<void>
   * @throws 写入失败时抛出错误
   */
  static async writeFile(filePath: string, content: string): Promise<void> {
    try {
      // 确保目录存在
      const dir = path.dirname(filePath);
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(filePath, content, 'utf-8');
    } catch (error) {
      throw new Error(`Failed to write file ${filePath}: ${error}`);
    }
  }

  /**
   * 追加内容到文件
   * @param filePath 文件路径
   * @param content 要追加的内容
   * @returns Promise<void>
   */
  static async appendFile(filePath: string, content: string): Promise<void> {
    try {
      const dir = path.dirname(filePath);
      await fs.mkdir(dir, { recursive: true });
      await fs.appendFile(filePath, content, 'utf-8');
    } catch (error) {
      throw new Error(`Failed to append to file ${filePath}: ${error}`);
    }
  }

  /**
   * 检查文件是否存在
   * @param filePath 文件路径
   * @returns 文件是否存在
   */
  static async exists(filePath: string): Promise<boolean> {
    try {
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 删除文件
   * @param filePath 文件路径
   * @returns Promise<void>
   */
  static async deleteFile(filePath: string): Promise<void> {
    try {
      await fs.unlink(filePath);
    } catch (error) {
      // 文件不存在时不抛出错误
      if ((error as any).code !== 'ENOENT') {
        throw new Error(`Failed to delete file ${filePath}: ${error}`);
      }
    }
  }

  /**
   * 创建目录（递归）
   * @param dirPath 目录路径
   * @returns Promise<void>
   */
  static async ensureDir(dirPath: string): Promise<void> {
    try {
      await fs.mkdir(dirPath, { recursive: true });
    } catch (error) {
      throw new Error(`Failed to create directory ${dirPath}: ${error}`);
    }
  }

  /**
   * 读取 JSON 文件
   * @param filePath 文件路径
   * @returns 解析后的 JSON 对象
   */
  static async readJSON<T = any>(filePath: string): Promise<T> {
    const content = await this.readFile(filePath);
    return JSON.parse(content) as T;
  }

  /**
   * 写入 JSON 文件
   * @param filePath 文件路径
   * @param data 要写入的数据
   * @returns Promise<void>
   */
  static async writeJSON(filePath: string, data: any): Promise<void> {
    const content = JSON.stringify(data, null, 2);
    await this.writeFile(filePath, content);
  }

  /**
   * 列出目录中的文件
   * @param dirPath 目录路径
   * @returns 文件列表
   */
  static async listFiles(dirPath: string): Promise<string[]> {
    try {
      return await fs.readdir(dirPath);
    } catch (error) {
      throw new Error(`Failed to list directory ${dirPath}: ${error}`);
    }
  }

  /**
   * 获取文件大小（字节）
   * @param filePath 文件路径
   * @returns 文件大小
   */
  static async getFileSize(filePath: string): Promise<number> {
    try {
      const stats = await fs.stat(filePath);
      return stats.size;
    } catch (error) {
      throw new Error(`Failed to get file size ${filePath}: ${error}`);
    }
  }

  /**
   * 清空文件内容
   * @param filePath 文件路径
   * @returns Promise<void>
   */
  static async clearFile(filePath: string): Promise<void> {
    await this.writeFile(filePath, '');
  }

  /**
   * 读取文件行列表
   * @param filePath 文件路径
   * @returns 行列表
   */
  static async readLines(filePath: string): Promise<string[]> {
    const content = await this.readFile(filePath);
    return content.split('\n').filter(line => line.trim() !== '');
  }

  /**
   * 写入行列表到文件
   * @param filePath 文件路径
   * @param lines 行列表
   * @returns Promise<void>
   */
  static async writeLines(filePath: string, lines: string[]): Promise<void> {
    const content = lines.join('\n');
    await this.writeFile(filePath, content);
  }

  /**
   * 复制文件
   * @param source 源文件路径
   * @param destination 目标文件路径
   * @returns Promise<void>
   */
  static async copyFile(source: string, destination: string): Promise<void> {
    try {
      const dir = path.dirname(destination);
      await fs.mkdir(dir, { recursive: true });
      await fs.copyFile(source, destination);
    } catch (error) {
      throw new Error(`Failed to copy file from ${source} to ${destination}: ${error}`);
    }
  }
}
