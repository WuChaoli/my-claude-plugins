/**
 * Token 计数器
 * 估算文本的 token 使用量
 */

export class TokenCounter {
  /**
   * 估算文本的 token 数量
   * 使用简化算法：
   * - 英文字符: 约 4 字符/token
   * - 中文字符: 约 1.5 字符/token
   * - 标点符号: 约 6 字符/token
   * - 空格: 约 10 字符/token
   * @param text 文本内容
   * @returns 估算的 token 数量
   */
  static countTokens(text: string): number {
    if (!text) {
      return 0;
    }

    let tokens = 0;

    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      const code = char.charCodeAt(0);

      // 中文字符范围
      if (this.isChinese(char, code)) {
        tokens += 0.67; // 1.5 字符/token
      }
      // 英文字母和数字
      else if (this.isAlphanumeric(code)) {
        tokens += 0.25; // 4 字符/token
      }
      // 空格
      else if (this.isSpace(code)) {
        tokens += 0.1; // 10 字符/token
      }
      // 标点符号
      else if (this.isPunctuation(code)) {
        tokens += 0.167; // 6 字符/token
      }
      // 其他字符
      else {
        tokens += 0.5; // 保守估计
      }
    }

    return Math.ceil(tokens);
  }

  /**
   * 判断是否为中文字符
   * @param char 字符
   * @param code Unicode 编码
   * @returns 是否为中文字符
   */
  private static isChinese(char: string, code: number): boolean {
    // 常用汉字范围
    if (code >= 0x4e00 && code <= 0x9fff) {
      return true;
    }
    // 扩展汉字范围
    if (code >= 0x3400 && code <= 0x4dbf) {
      return true;
    }
    if (code >= 0x20000 && code <= 0x2a6df) {
      return true;
    }
    // 中文标点
    const chinesePunctuation = '，。、；：？！""\'\'()【】《》「」';
    return chinesePunctuation.includes(char);
  }

  /**
   * 判断是否为字母或数字
   * @param code Unicode 编码
   * @returns 是否为字母或数字
   */
  private static isAlphanumeric(code: number): boolean {
    return (
      (code >= 48 && code <= 57) || // 数字 0-9
      (code >= 65 && code <= 90) || // 大写字母 A-Z
      (code >= 97 && code <= 122) // 小写字母 a-z
    );
  }

  /**
   * 判断是否为空格
   * @param code Unicode 编码
   * @returns 是否为空格
   */
  private static isSpace(code: number): boolean {
    return code === 32 || code === 9 || code === 10 || code === 13;
  }

  /**
   * 判断是否为标点符号
   * @param code Unicode 编码
   * @returns 是否为标点符号
   */
  private static isPunctuation(code: number): boolean {
    const punctuation = '!@#$%^&*()_+-=[]{}|;:,./<>?';
    return punctuation.includes(String.fromCharCode(code));
  }

  /**
   * 估算多段文本的 token 数量
   * @param texts 文本数组
   * @returns 总 token 数量
   */
  static countTokensBatch(texts: string[]): number {
    return texts.reduce((total, text) => total + this.countTokens(text), 0);
  }

  /**
   * 计算字符串的字符数
   * @param text 文本内容
   * @returns 字符数
   */
  static countChars(text: string): number {
    return text ? text.length : 0;
  }

  /**
   * 计算字节数（UTF-8 编码）
   * @param text 文本内容
   * @returns 字节数
   */
  static countBytes(text: string): number {
    return Buffer.byteLength(text, 'utf8');
  }

  /**
   * 获取文本统计信息
   * @param text 文本内容
   * @returns 统计信息
   */
  static getStats(text: string): {
    tokens: number;
    chars: number;
    bytes: number;
    lines: number;
  } {
    return {
      tokens: this.countTokens(text),
      chars: this.countChars(text),
      bytes: this.countBytes(text),
      lines: text.split('\n').length,
    };
  }
}
