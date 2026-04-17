import * as pdfjsLib from 'pdfjs-dist'

// PDF.js 워커를 CDN에서 불러와 배포 환경에서의 경로 문제를 방지합니다.
const PDFJS_VERSION = '4.4.168'
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}/pdf.worker.min.mjs`

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY

// 우선순위 순으로 시도할 모델 목록 (안정성 위주)
const GEMINI_MODELS = [
  'gemini-2.0-flash',
  'gemini-1.5-flash',
  'gemini-1.5-pro',
]

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms))

/**
 * 여러 모델을 순서대로 시도하는 fetch 헬퍼
 */
async function fetchWithFallback(buildBody) {
  let lastError
  // 각 모델별로 최대 3번까지 재시도 (지수 백오프 적용)
  const MAX_RETRIES_PER_MODEL = 3
  
  for (const model of GEMINI_MODELS) {
    for (let attempt = 0; attempt < MAX_RETRIES_PER_MODEL; attempt++) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(buildBody()),
          }
        )
        
        if (!res.ok) {
          const err = await res.json().catch(() => ({}))
          const msg = err?.error?.message || `Gemini API 오류 (${res.status})`
          
          // 429(할당초과) 또는 503(서버과부하)의 경우 지수 백오프 후 재시도
          if ([429, 503].includes(res.status)) {
            const delay = Math.pow(2, attempt) * 2000 // 2s, 4s, 8s...
            console.warn(`[${model}] ${res.status} 오류. ${delay}ms 후 재시도 (${attempt + 1}/${MAX_RETRIES_PER_MODEL})`)
            await sleep(delay)
            lastError = new Error(msg)
            continue
          }
          
          // 400, 404 등 모델 미지원 시 다음 모델로 즉시 전환
          if ([400, 404].includes(res.status)) {
            console.warn(`[${model}] 모델 미지원(${res.status}), 다음 모델 시도`)
            lastError = new Error(msg)
            break // 시도 중단하고 다음 모델로
          }
          
          throw new Error(msg)
        }
        
        const data = await res.json()
        console.log(`[Gemini 응답 모델] ${model}`)
        return data
      } catch (err) {
        lastError = err
        const delay = Math.pow(2, attempt) * 1000
        console.warn(`[${model}] 호출 오류. ${delay}ms 후 재시도:`, err.message)
        await sleep(delay)
      }
    }
  }
  throw lastError || new Error('모든 Gemini 모델 호출 실패 (할당량 초과일 수 있습니다)')
}

/**
 * PDF 첫 페이지를 고해상도 PNG base64로 렌더링
 */
async function renderPageToBase64(file, pageNum = 1) {
  const arrayBuffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({
    data: arrayBuffer,
    cMapUrl: `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/cmaps/`,
    cMapPacked: true,
  }).promise
  const page = await pdf.getPage(pageNum)

  const scale = 2.0  // 고해상도
  const viewport = page.getViewport({ scale })

  const canvas = document.createElement('canvas')
  canvas.width = viewport.width
  canvas.height = viewport.height
  const ctx = canvas.getContext('2d')

  await page.render({ canvasContext: ctx, viewport }).promise

  // base64에서 "data:image/png;base64," 부분 제거
  return canvas.toDataURL('image/png').split(',')[1]
}

/**
 * PDF에서 텍스트 추출 (텍스트 기반 PDF용)
 */
export async function extractTextFromPdf(file) {
  const arrayBuffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({
    data: arrayBuffer,
    cMapUrl: `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/cmaps/`,
    cMapPacked: true,
  }).promise

  let fullText = ''
  const pagesToRead = Math.min(5, pdf.numPages)
  for (let i = 1; i <= pagesToRead; i++) {
    const page = await pdf.getPage(i)
    const content = await page.getTextContent()
    fullText += content.items.map(item => item.str).join('\n') + '\n\n'
  }
  return { fullText, numPages: pdf.numPages }
}

/**
 * Gemini 텍스트 API로 서지정보 추출
 */
export async function extractWithGeminiText(text) {
  if (!GEMINI_API_KEY) throw new Error('Gemini API 키가 없습니다.')

  const trimmedText = text.slice(0, 4000)
  const prompt = `이 텍스트는 한국 논문의 앞부분입니다.
아래 서지정보 7가지를 분석하여 반드시 아래 JSON 형식으로만 응답하세요.
찾을 수 없는 항목은 빈 문자열. 마크다운/설명 금지.

{
  "title": "논문 전체 제목",
  "author": "저자 이름",
  "year": "연도 4자리 숫자",
  "university": "대학교명",
  "department": "학과 또는 전공명",
  "degree": "박사 또는 석사 또는 학사",
  "advisor": "지도교수 이름",
  "keywords": ["키워드1", "키워드2", "키워드3"],
  "summary": "논문의 핵심 내용을 한 문장으로 요약"
}

텍스트:
---
${trimmedText}
---`

  const data = await fetchWithFallback(() => ({
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0, maxOutputTokens: 1024 },
  }))

  const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || ''
  console.log('[Gemini Text 응답]', raw)

  const jsonMatch = raw.match(/\{[\s\S]*\}/)
  if (!jsonMatch) throw new Error(`JSON 파싱 실패: ${raw.slice(0, 200)}`)

  return JSON.parse(jsonMatch[0])
}

/**
 * Gemini Vision API로 이미지 기반 첫 페이지 서지정보 추출
 */
export async function extractWithGeminiVision(file) {
  if (!GEMINI_API_KEY) throw new Error('Gemini API 키가 없습니다.')

  const base64Image = await renderPageToBase64(file, 1)

  const prompt = `이 이미지는 한국 논문 표지 페이지입니다.
아래 서지정보를 찾아 반드시 아래 JSON 형식으로만 응답하세요. 마크다운/설명 금지.

{
  "title": "논문 전체 제목",
  "author": "저자 이름",
  "year": "연도 4자리",
  "university": "대학교명",
  "department": "학과/전공명",
  "degree": "박사/석사/학사",
  "advisor": "지도교수",
  "keywords": ["키워드1", "키워드2", "키워드3"],
  "summary": "논문의 내용을 한 문장으로 요약"
}`

  const data = await fetchWithFallback(() => ({
    contents: [{
      parts: [
        { text: prompt },
        { inlineData: { mimeType: 'image/png', data: base64Image } }
      ]
    }],
    generationConfig: { temperature: 0, maxOutputTokens: 1024 },
  }))

  const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || ''
  console.log('[Gemini Vision 응답]', raw)

  const jsonMatch = raw.match(/\{[\s\S]*\}/)
  if (!jsonMatch) throw new Error(`JSON 파싱 실패: ${raw.slice(0, 200)}`)

  return JSON.parse(jsonMatch[0])
}

/**
 * Fallback: 정규식 기반 파싱
 */
export function parseBibliography(text) {
  const info = { title: '', author: '', year: '', university: '', department: '', degree: '', advisor: '', keywords: [], summary: '' }

  // 1. 연도 추출 (가장 먼저 나오는 1900년대나 2000년대 연도)
  const yearMatch = text.match(/(?:20\d{2}|19\d{2})/)
  if (yearMatch) info.year = yearMatch[0]

  // 2. 학위 추출
  if (/박사/.test(text))      info.degree = '박사'
  else if (/석사/.test(text)) info.degree = '석사'
  else if (/학사/.test(text)) info.degree = '학사'

  // 3. 대학교 추출
  const uniPatterns = [/([가-힣]{2,8}대학교)/, /([가-힣]{2,8}대학원)/, /([가-힣]{2,8}대학)/]
  for (const pat of uniPatterns) {
    const m = text.match(pat)
    if (m) { info.university = m[1]; break }
  }

  // 4. 지도교수 추출
  const advisorPatterns = [
    /지도\s*교수\s*[:\uff1a]?\s*([가-힣]{2,5})/,
    /지도\s*위원\s*[:\uff1a]?\s*([가-힣]{2,5})/,
  ]
  for (const pat of advisorPatterns) {
    const m = text.match(pat)
    if (m) { info.advisor = m[1].trim(); break }
  }

  // 5. 전공/학과 추출
  const deptPatterns = [/([가-힣]{2,12}(?:학과|학부|전공))/, /전\s*공\s*[:\uff1a]?\s*([가-힣]{2,12})/]
  for (const pat of deptPatterns) {
    const m = text.match(pat)
    if (m) { info.department = m[1]; break }
  }

  // 6. 저자 추출 (기존 정규식 외에, 휴리스틱으로도 보완)
  const authorPatterns = [
    /저\s*자\s*[:\uff1a]?\s*([가-힣]{2,5})/,
    /연\s*구\s*자\s*[:\uff1a]?\s*([가-힣]{2,5})/,
    /성\s*명\s*[:\uff1a]?\s*([가-힣]{2,5})/,
    /제출자\s*[:\uff1a]?\s*([가-힣]{2,5})/,
    /([가-힣]{2,4})\s*저(?:\s|$)/,
  ]
  for (const pat of authorPatterns) {
    const m = text.match(pat)
    if (m) { info.author = m[1]; break }
  }

  // 7. 텍스트 라인 기반 휴리스틱 (정규식으로 못 찾은 제목과 저자 찾기)
  const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 1)
  
  // 제목 후보: 보통 맨 앞쪽 라인 중 문장이 길고 대학교명 등이 아닌 것
  if (!info.title && lines.length > 0) {
    const skipWords = ['석사', '박사', '학위', '논문', '연구', '졸업', '지도교수', '성명', '인준']
    const potentialTitleLine = lines.slice(0, 10).find(l => {
      if (l.length < 5) return false
      // 대학교 명이나 학위 논문이라는 글자가 있는 단순 줄은 건너뜀
      if (skipWords.some(w => l.includes(w)) && l.length < 15) return false
      return true
    })
    if (potentialTitleLine) {
      info.title = potentialTitleLine.replace(/_/g, '').trim()
    }
  }

  // 저자 후보: 이름 형태 (3글자, 성씨 포함) - 정규식 실패 시 적용
  if (!info.author && lines.length > 0) {
    // 흔한 한국인 성씨
    const firstNames = '김이박최정강조윤장임한오서신권황안송전홍유고문양손배조백허유남심노정하곽성차주우구신임나전민유진지엄채원천방공강현함변염양변여추노도소신석선설마길주연방위표명기반왕금옥육진인가어과국'
    for (let i = 0; i < Math.min(15, lines.length); i++) {
      const line = lines[i].replace(/\s/g, ''); // 공백 제거 후 3글자인지 확인
      if (line.length === 3 && firstNames.includes(line[0])) {
        info.author = lines[i]
        break
      }
    }
  }

  return info
}
