import { THOUGHT_MAX_LEN } from '../quoteRules';

/** 감상·내 생각의 글자 수. 제한이 생기기 전에 쓴 긴 글은 넘친 채로 보인다 */
export default function CharCount({ text }: { text: string }) {
  return (
    <small className={`charcount ${text.length >= THOUGHT_MAX_LEN ? 'full' : ''}`}>
      {text.length}/{THOUGHT_MAX_LEN}자
    </small>
  );
}
