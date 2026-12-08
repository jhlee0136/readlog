export interface Quote {
  id: string;
  text: string;
  page?: number;
  createdAt: string;
}

export type Visibility = 'private' | 'followers' | 'public';

export interface Reading {
  id: string;
  isbn: string;
  title: string;
  author: string;
  pages: number | null;
  cover: string;
  kdc?: string; // 한국십진분류 주류: '000'~'900'
  startDate: string; // YYYY-MM-DD
  endDate?: string; // 다 읽은 날. 없으면 "읽는 중"
  rating?: number; // 1~5 (0.5 단위 가능)
  review?: string;
  visibility?: Visibility; // 로그인 모드에서만 사용 (기본 비공개)
  quotes: Quote[];
}
