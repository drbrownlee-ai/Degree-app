import { handleUpload } from '@vercel/blob/client';

export default async function handler(request, response) {
  // BLOB_READ_WRITE_TOKEN 확인 (배포 환경에서 필수)
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    console.error('Missing BLOB_READ_WRITE_TOKEN in environment variables.');
    return response.status(500).json({ 
      error: '클라우드 저장소 설정(BLOB_READ_WRITE_TOKEN)이 누락되었습니다. Vercel 설정을 확인해주세요.' 
    });
  }

  try {
    // Vercel Node.js 함수에서는 request.body가 이미 JSON으로 파싱되어 있을 수 있습니다.
    // 만약 request.json()을 시도하면 에러가 날 수 있으므로 body를 직접 사용합니다.
    const body = request.body;
    
    if (!body) {
      return response.status(400).json({ error: '요청 본문(body)이 비어 있습니다.' });
    }

    const jsonResponse = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        // 여기에 인증 로직을 추가할 수 있습니다.
        // 현재는 모든 PDF 파일을 허용하는 로직으로 구성합니다.
        return {
          allowedContentTypes: ['application/pdf'],
          tokenPayload: JSON.stringify({
            // 업로드 완료 시 참고할 데이터 (필요 시)
            pathname,
          }),
        };
      },
      onUploadCompleted: async ({ blob, tokenPayload }) => {
        // 업로드 완료 시 실행되는 서버측 로직 (필요 시)
        console.log('Blob upload completed on server:', blob);
      },
    });

    return response.status(200).json(jsonResponse);
  } catch (error) {
    console.error('Blob upload handler error:', error);
    return response.status(400).json({
      error: error instanceof Error ? error.message : 'Unknown upload handler error',
    });
  }
}
