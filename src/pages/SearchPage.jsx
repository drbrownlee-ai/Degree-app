import { useState, useEffect } from 'react'
import { Search, Save, Check, SearchCode } from 'lucide-react'

export default function SearchPage({ papers = [], onAdd }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  
  const [savedItems, setSavedItems] = useState(() => {
    const saved = localStorage.getItem('degreehelper_saved_biblio')
    try {
        return saved ? JSON.parse(saved) : []
    } catch {
        return []
    }
  })

  useEffect(() => {
    localStorage.setItem('degreehelper_saved_biblio', JSON.stringify(savedItems))
  }, [savedItems])

  const handleSearch = async (e) => {
    e.preventDefault()
    if (!query.trim()) return
    
    setLoading(true)
    
    // URL이 입력된 경우 웹 스크래핑 방식으로 추출
    if (query.startsWith('http://') || query.startsWith('https://')) {
      try {
        let html;
        if (query.includes('riss.kr')) {
          // RISS 링크의 경우 CORS 문제 해결을 위해 내부 프록시(/api/riss) 모드 사용
          const urlObj = new URL(query);
          const proxyPath = '/api/riss' + urlObj.pathname + urlObj.search;
          
          console.log('Fetching from RISS proxy:', proxyPath);
          const res = await fetch(proxyPath);
          
          if (!res.ok) {
            let errorMsg = `RISS Proxy Error (Status: ${res.status})`;
            try {
              const errData = await res.json();
              if (errData.error) errorMsg = errData.error;
            } catch (e) { /* ignore json parse error */ }
            throw new Error(errorMsg);
          }
          html = await res.text();
        } else {
          // 다른 DB URL인 경우 기존 allorigins 프록시 사용
          const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(query)}`
          const res = await fetch(proxyUrl)
          const data = await res.json()
          html = data.contents;
        }

        if (!html || html.length < 100) {
          throw new Error('문서 내용을 가져오지 못했거나 내용이 너무 짧습니다.');
        }
        
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, "text/html");
        
        let title = doc.querySelector('title')?.innerText || '';
        if (title.includes(' | RISS')) title = title.split(' | RISS')[0].trim();
        else if (title.includes('| RISS')) title = title.split('| RISS')[0].trim();
        
        const extractMeta = (selectors) => {
          for (const s of selectors) {
            const el = doc.querySelector(`meta[name="${s}"], meta[property="${s}"]`);
            if (el && el.content) return el.content.trim();
          }
          return null;
        };

        let author = extractMeta(['citation_author', 'author', 'DC.Creator', 'og:article:author']);
        let year = extractMeta(['citation_publication_date', 'citation_date', 'DC.Date']);
        let journal = extractMeta(['citation_journal_title', 'citation_publisher', 'DC.Publisher', 'og:site_name']);
        
        let degree = '';
        let department = '';
        let advisor = '';
        let keywords = [];

        // 본문 텍스트 내에서 학위 및 전공 추출 (태그 제거 후 분석)
        const plainText = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
        
        // 정규식 디버깅용 로그
        console.log('Parsing plain text length:', plainText.length);

        const degreeFullMatch = plainText.match(/학위논문\((박사|석사|학사)\)[^-]*--[^,]+,\s*([^,0-9]+)/);
        
        if (degreeFullMatch) {
            degree = degreeFullMatch[1].trim();
            department = degreeFullMatch[2].replace(/전공$/, '').trim();
        } else {
            // 다른 텍스트 패턴 (예: 학위논문사항 학위논문(석사) ...)
            const textMatch = plainText.match(/학위논문사항\s*(.*?)[0-9]{4}/);
            if (textMatch) {
                const txt = textMatch[1];
                if (txt.includes('박사')) degree = '박사';
                else if (txt.includes('석사')) degree = '석사';
                else if (txt.includes('학사')) degree = '학사';
                
                const parts = txt.split(',');
                if (parts.length > 1) {
                    department = parts[1].replace(/전공$/, '').trim();
                }
            }
        }

        // 지도교수 추출
        const advisorMatch = html.match(/queryText=tutor,([^&"']+)/i);
        if (advisorMatch && advisorMatch[1]) {
            try { advisor = decodeURIComponent(advisorMatch[1]); } catch(e) {}
        }
        
        // 주제어 추출
        const keywordMatch = plainText.match(/작성언어.*?주제어\s+(.*?)(?:DDC|KDC|판사항|발행국|기타서명)/);
        if (keywordMatch && keywordMatch[1]) {
            keywords = keywordMatch[1].split(';').map(k => k.replace(/&nbsp;/g, '').trim()).filter(k => k.length > 0);
        }

        // RISS 등 특정 포맷에 대한 Fallback
        if (!author && plainText.includes('저자')) {
          const m = html.match(/저자[^<]*.*?<a[^>]*>([^<]+)<\/a>/is)
          if(m && m[1]) author = m[1].trim()
        }
        if (!year && plainText.includes('발행연도')) {
          const m = html.match(/발행연도[^<]*.*?<p>([0-9]{4}).*?<\/p>/is)
          if(m && m[1]) year = m[1].trim()
        }
        
        const id = 'ext-' + Date.now();
        setResults([{
          id, 
          title: title || '제목 없음', 
          author: author || '저자 불명', 
          journal: journal || '출판사/학보사 불명', 
          year: year || '연도 미상',
          degree,
          department,
          advisor,
          keywords
        }]);

        if (showToast) showToast('URL에서 서지정보를 추출했습니다.');
      } catch (err) {
        console.error('URL Parsing Error:', err)
        alert(`URL 문서 파싱에 실패했습니다.\n사유: ${err.message}`)
      } finally {
        setLoading(false)
      }
      return
    }

    // 일반 키워드인 경우 Crossref API 사용
    try {
      const res = await fetch(`https://api.crossref.org/works?query=${encodeURIComponent(query)}&rows=10`)
      const data = await res.json()
      
      const parsed = (data.message?.items || []).map(item => ({
        id: item.DOI || Math.random().toString(),
        title: item.title?.[0] || '제목 없음',
        author: item.author?.map(a => `${a.family || ''} ${a.given || ''}`.trim()).join(', ') || '저자 불명',
        journal: item['container-title']?.[0] || '학술지 불명',
        year: item.issued?.['date-parts']?.[0]?.[0] || '연도 미상'
      }))
      setResults(parsed)
    } catch (err) {
      console.error(err)
      alert('검색 중 오류가 발생했습니다.')
    } finally {
      setLoading(false)
    }
  }

  const handleSave = (item) => {
    // 1. 현재 검색 페이지 하단 목록을 위해 로컬 state에 저장
    if (!savedItems.find(s => s.id === item.id)) {
      setSavedItems(prev => [item, ...prev])
    }
    
    // 2. 전체 서지정보 (인덱스 창 등)를 관리하는 papers 앱 상태에도 추가
    if (onAdd && !papers.find(p => p.id === item.id || p.title === item.title)) {
      onAdd({
        id: item.id,
        title: item.title,
        author: item.author,
        year: item.year,
        university: item.journal || '', // SearchPage의 학술지/출판사를 대학교 란에 표기
        department: item.department || '검색됨', // 추출된 학과 또는 '검색됨'
        degree: item.degree || '',
        advisor: item.advisor || '',
        keywords: item.keywords || [],
        fileName: 'URL 검색',
        status: 'done',
        uploadedAt: new Date().toISOString().slice(0, 10),
      })
    }
  }

  const isSaved = (id) => savedItems.some(item => item.id === id) || papers.some(p => p.id === id)

  return (
    <div className="animate-fade-up">
      <div className="page-header">
        <h1 className="page-title">🔍 서지정보 검색 & URL 추출</h1>
        <p className="page-subtitle">키워드로 논문을 검색하거나 DB 사이트(RISS 등) URL을 직접 입력해 서지정보를 추출합니다.</p>
      </div>

      <div style={{ marginBottom: '2rem' }}>
        <form onSubmit={handleSearch} style={{ display: 'flex', gap: '0.5rem' }}>
          <input
            type="text"
            className="search-input"
            placeholder="논문 키워드 또는 RISS 등 논문 DB URL을 입력하세요..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ flex: 1, padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--color-border)', backgroundColor: 'var(--color-bg-secondary)' }}
          />
          <button
            type="submit"
            disabled={loading}
            className="upload-btn"
            style={{ padding: '0 1.5rem', borderRadius: '8px', cursor: loading ? 'not-allowed' : 'pointer' }}
          >
            <Search size={18} style={{ marginRight: '0.5rem' }} />
            {loading ? '검색 중...' : '검색'}
          </button>
        </form>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
        {/* 검색 결과 */}
        <div className="table-wrap">
          <div className="section-header" style={{ padding: '1rem', borderBottom: '1px solid var(--color-border)' }}>
            <div className="section-title">
              <SearchCode size={16} />
              검색 결과
              <span className="badge badge-primary" style={{ marginLeft: 4 }}>{results.length}</span>
            </div>
          </div>
          
          <div style={{ padding: '1rem' }}>
            {results.length === 0 ? (
              <div className="empty-state" style={{ padding: '2rem 1rem' }}>
                <div className="empty-state-title">검색된 정보가 없습니다.</div>
              </div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th style={{ width: '40%' }}>제목</th>
                    <th style={{ width: '20%' }}>저자</th>
                    <th style={{ width: '20%' }}>학술지</th>
                    <th>연도</th>
                    <th>저장</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((r) => (
                    <tr key={r.id}>
                      <td><div className="td-title" style={{ fontSize: '0.85rem' }}>{r.title}</div></td>
                      <td style={{ fontSize: '0.8rem' }}>{r.author}</td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>{r.journal}</td>
                      <td style={{ fontSize: '0.8rem' }}>{r.year}</td>
                      <td>
                        <button
                          onClick={() => handleSave(r)}
                          disabled={isSaved(r.id)}
                          style={{
                            padding: '0.3rem 0.6rem',
                            borderRadius: '4px',
                            border: 'none',
                            backgroundColor: isSaved(r.id) ? 'var(--color-bg-secondary)' : 'var(--color-primary)',
                            color: isSaved(r.id) ? 'var(--color-text-muted)' : '#fff',
                            cursor: isSaved(r.id) ? 'default' : 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            fontSize: '0.75rem'
                          }}
                        >
                          {isSaved(r.id) ? <Check size={12} /> : <Save size={12} />}
                          {isSaved(r.id) ? '저장됨' : '저장'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* 저장된 목록 */}
        <div className="table-wrap">
          <div className="section-header" style={{ padding: '1rem', borderBottom: '1px solid var(--color-border)' }}>
            <div className="section-title">
              <Save size={16} />
              누적 저장된 서지정보
              <span className="badge badge-primary" style={{ marginLeft: 4 }}>{savedItems.length}</span>
            </div>
            {savedItems.length > 0 && (
                <button 
                  onClick={() => {
                      if(window.confirm('저장된 목록을 모두 지우시겠습니까?')) {
                          setSavedItems([])
                      }
                  }}
                  style={{ fontSize: '0.75rem', background: 'none', border: '1px solid var(--color-border)', cursor: 'pointer', padding: '0.3rem 0.5rem', borderRadius: '4px' }}
                >
                  초기화
                </button>
            )}
          </div>
          
          <div style={{ padding: '1rem' }}>
            {savedItems.length === 0 ? (
              <div className="empty-state" style={{ padding: '2rem 1rem' }}>
                <div className="empty-state-title">저장된 항목이 없습니다.</div>
              </div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th style={{ width: '40%' }}>제목</th>
                    <th style={{ width: '20%' }}>저자</th>
                    <th style={{ width: '20%' }}>학술지</th>
                    <th>연도</th>
                  </tr>
                </thead>
                <tbody>
                  {savedItems.map((r) => (
                    <tr key={r.id}>
                      <td><div className="td-title" style={{ fontSize: '0.85rem' }}>{r.title}</div></td>
                      <td style={{ fontSize: '0.8rem' }}>{r.author}</td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>{r.journal}</td>
                      <td style={{ fontSize: '0.8rem' }}>{r.year}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
