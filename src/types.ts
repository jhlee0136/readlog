export interface Quote {
  id: string;
  text: string;
  page?: number;
  createdAt: string;
  isPublic?: boolean; // 글귀 공개 (기본 비공개. 책 공개 범위 안에서만 보인다)
  note?: string; // 글귀에 덧붙인 내 생각 (선택)
  notePublic?: boolean; // 내 생각도 공개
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
  startDate: string; // YYYY-MM-DD. 모르면 ''
  endDate?: string; // 다 읽은 날. 시작한 날만 있으면 "읽는 중", 둘 다 없으면 날짜를 모르는 읽은 책
  currentPage?: number; // 읽는 중일 때 어디까지 읽었는지
  rating?: number; // 1~5 (0.5 단위 가능)
  review?: string;
  visibility?: Visibility; // 로그인 모드에서만 사용 (기본 비공개)
  quotes: Quote[];
}
