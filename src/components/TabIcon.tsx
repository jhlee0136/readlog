// 아래 메뉴 아이콘 (선 두께를 맞춘 24px 그림)
const PATHS: Record<string, string> = {
  shelf: 'M4 4h4v15H4zM10 7h4v12h-4zM16.2 6.4l3.6-.9 3 13.2-3.6.9zM2 21h20',
  calendar: 'M4 6h16v14H4zM4 10.5h16M8.5 3.5v4M15.5 3.5v4',
  feed: 'M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5',
  explore: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.2 16.2L21 21',
  wrapped: 'M5 20V12M10 20V5M15 20v-6M20 20V9',
};

export default function TabIcon({ name }: { name: string }) {
  return (
    <svg className="tabicon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
