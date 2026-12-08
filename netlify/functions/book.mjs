// ISBN → 책 정보. 네이버 도서 검색(표지·제목·저자) + 국립중앙도서관 ISBN 서지정보(쪽수·KDC)를 합친다.
// API 키는 서버 환경변수로만 사용 (브라우저에 노출되지 않음).
//   NL_CERT_KEY, NAVER_CLIENT_ID, NAVER_CLIENT_SECRET (또는 KAKAO_REST_KEY)

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=86400' },
  });

const strip = (s = '') => s.replace(/<[^>]*>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').trim();
const https = (u = '') => u.replace(/^http:\/\//, 'https://');

// 국립중앙도서관 ISBN 서지정보: KDC 분류기호(예: "813.7") → 주류("800"). 쪽수는 "320 p." 같은 문자열에서 숫자만 뽑는다.
const pick = (o, ...keys) => keys.map((k) => o?.[k]).find((v) => v != null && String(v).trim() !== '');
async function nl(isbn, key) {
  const url =
    `https://www.nl.go.kr/seoji/SearchApi.do?cert_key=${encodeURIComponent(key)}` +
    `&result_style=json&page_no=1&page_size=1&isbn=${isbn}`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const data = await res.json();
  const doc = (data.docs ?? data.DOCS ?? [])[0];
  if (!doc) return null;
  const pages = parseInt(String(pick(doc, 'PAGE', 'PAGES', 'PAGE_CNT') ?? '').replace(/[^0-9]/g, ''), 10);
  const k = String(pick(doc, 'KDC', 'SUBJECT') ?? '').match(/\d/);
  return {
    title: strip(String(pick(doc, 'TITLE') ?? '')),
    author: strip(String(pick(doc, 'AUTHOR') ?? '')),
    pages: pages > 0 ? pages : null,
    kdc: k ? k[0] + '00' : '',
    cover: https(String(pick(doc, 'TITLE_URL') ?? '')),
  };
}

async function naver(isbn, id, secret) {
  const res = await fetch(`https://openapi.naver.com/v1/search/book_adv.json?d_isbn=${isbn}`, {
    headers: { 'X-Naver-Client-Id': id, 'X-Naver-Client-Secret': secret },
  });
  if (!res.ok) return null;
  const item = (await res.json()).items?.[0];
  if (!item) return null;
  return {
    source: 'naver',
    title: strip(item.title),
    author: strip(item.author).split('^').join(', '),
    pages: null, // 네이버는 쪽수를 제공하지 않음
    cover: https(item.image),
    kdc: '',
  };
}

async function kakao(isbn, key) {
  const res = await fetch(`https://dapi.kakao.com/v3/search/book?target=isbn&query=${isbn}`, {
    headers: { Authorization: `KakaoAK ${key}` },
  });
  if (!res.ok) return null;
  const d = (await res.json()).documents?.[0];
  if (!d) return null;
  return {
    title: strip(d.title),
    author: (d.authors ?? []).join(', '),
    cover: bigCover(d.thumbnail ?? ''),
  };
}

// 카카오 썸네일은 120x174 로 줄어든 주소다. 같은 주소의 크기 지정(R120x174)을 키우면 원본 크기(보통 ~460x660)까지 받을 수 있다.
const bigCover = (u) => https(u).replace(/\/thumb\/R\d+x\d+(\.q\d+)?\//, '/thumb/R640x0.q90/');

export async function lookup(isbn, env) {
  if (!/^(\d{13}|\d{9}[\dX])$/i.test(isbn)) return json({ error: 'bad_isbn' }, 400);
  const { NL_CERT_KEY, NAVER_CLIENT_ID, NAVER_CLIENT_SECRET, KAKAO_REST_KEY } = env;
  if (!NL_CERT_KEY && !NAVER_CLIENT_ID && !KAKAO_REST_KEY) return json({ error: 'no_key' }, 503);
  try {
    // 네이버(표지·제목·저자) + 국립중앙도서관(쪽수·분류). 한쪽이 실패해도 나머지로 응답한다.
    const [n, l] = await Promise.all([
      NAVER_CLIENT_ID
        ? naver(isbn, NAVER_CLIENT_ID, NAVER_CLIENT_SECRET).catch(() => null)
        : KAKAO_REST_KEY
          ? kakao(isbn, KAKAO_REST_KEY).catch(() => null)
          : null,
      NL_CERT_KEY ? nl(isbn, NL_CERT_KEY).catch(() => null) : null,
    ]);
    if (!n && !l) return json({ error: 'not_found' }, 404);
    return json({
      source: n ? (NAVER_CLIENT_ID ? 'naver' : 'kakao') : 'nl',
      title: n?.title || l?.title || '',
      author: n?.author || l?.author || '',
      pages: l?.pages ?? null,
      cover: n?.cover || l?.cover || '',
      kdc: l?.kdc ?? '',
    });
  } catch {
    return json({ error: 'upstream' }, 502);
  }
}

export default async (req) => {
  const isbn = new URL(req.url).searchParams.get('isbn') ?? '';
  return lookup(isbn.replace(/[^0-9X]/gi, ''), process.env);
};

export const config = { path: '/api/book' };
