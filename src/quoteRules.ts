// 저작권 보호: 남에게 보이는 문장(공개, 카드 공유)은 짧게, 한 책에서 몇 개까지만.
// 나만 보는 기록에는 제한이 없다
import type { Quote } from './types';

export const PUBLIC_MAX_LEN = 200;
export const PUBLIC_MAX_PER_BOOK = 5;

/** 책 감상과 문장에 덧붙이는 내 생각의 길이 */
export const THOUGHT_MAX_LEN = 180;

export const PUBLIC_NOTICE = '저작권 보호를 위해 짧게 옮기고, 내 생각도 함께 남겨 주세요.';

/** 이 문장을 공개할 수 없는 이유. 공개해도 되면 ''. others: 같은 책의 다른 문장들 */
export function publicBlock(text: string, others: Quote[]): string {
  const len = text.trim().length;
  if (len > PUBLIC_MAX_LEN) return `공개는 ${PUBLIC_MAX_LEN}자까지예요 (지금 ${len}자). 나만 보기로는 저장돼요.`;
  if (others.filter((q) => q.isPublic).length >= PUBLIC_MAX_PER_BOOK) return `한 책에서 공개하는 문장은 ${PUBLIC_MAX_PER_BOOK}개까지예요.`;
  return '';
}
