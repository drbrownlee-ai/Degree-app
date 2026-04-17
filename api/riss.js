export default async function handler(request, response) {
  const { url: requestUrl } = request;
  
  // /api/riss 이후의 경로와 쿼리를 추출하여 RISS 주소로 변환
  // Vercel에서 request.url은 전체 경로를 포함할 수 있으므로, /api/riss 위치를 정확히 찾거나 
  // query 파라미터를 사용하도록 보완합니다.
  let rissPath = '';
  const rissBase = '/api/riss';
  const rissIdx = requestUrl.indexOf(rissBase);
  
  if (rissIdx !== -1) {
    rissPath = requestUrl.substring(rissIdx + rissBase.length);
  } else {
    rissPath = requestUrl;
  }
    
  const rissTarget = `https://www.riss.kr${rissPath}`;

  console.log(`Proxying RISS request: ${rissTarget}`);

  try {
    const res = await fetch(rissTarget, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
        'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7',
      },
      // 타임아웃 방지를 위해 약간의 대기 시간 설정 (RISS가 느릴 수 있음)
      signal: AbortSignal.timeout(10000) 
    });

    if (!res.ok) {
      return response.status(res.status).json({ error: `RISS returned status ${res.status}` });
    }

    // RISS는 EUC-KR 인코딩을 주로 사용하므로 Buffer로 받아 수동 디코딩합니다.
    const arrayBuffer = await res.arrayBuffer();
    
    // 응답 헤더에서 charset 확인 (기본값 euc-kr)
    const contentType = res.headers.get('content-type') || '';
    const charsetMatch = contentType.match(/charset=([^;]+)/i);
    const charset = charsetMatch ? charsetMatch[1].toLowerCase() : 'euc-kr';
    
    let html;
    try {
      const decoder = new TextDecoder(charset);
      html = decoder.decode(arrayBuffer);
    } catch (decodeErr) {
      console.warn('TextDecoder failed, falling back to utf-8:', decodeErr);
      const fallbackDecoder = new TextDecoder('utf-8');
      html = fallbackDecoder.decode(arrayBuffer);
    }
    
    // 클라이언트에는 UTF-8로 변환된 HTML을 전송
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    return response.status(200).send(html);
  } catch (error) {
    console.error('RISS Proxy Error:', error);
    const message = (error.name === 'TimeoutError') ? 'RISS 서버 응답 시간이 초과되었습니다.' : error.message;
    return response.status(500).json({ error: message });
  }
}
