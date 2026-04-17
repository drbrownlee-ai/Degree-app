import { useState } from 'react'
import { BookOpen, Tag, Plus, X, CloudOff, Edit3, Save, CheckCircle2 } from 'lucide-react'

function SummaryCard({ paper, onUpdate }) {
  const [newKeyword, setNewKeyword] = useState('')
  const [memo, setMemo] = useState(paper.memo || '')
  const [memoSaved, setMemoSaved] = useState(false)
  // 글로벌 상태와 동기화
  const keywords = paper.keywords || []

  const handleAddKeyword = (e) => {
    e.preventDefault()
    if (!newKeyword.trim()) return
    const updated = [...keywords, newKeyword.trim()]
    setNewKeyword('')
    if (onUpdate) onUpdate(paper.id, { keywords: updated })
  }

  const handleRemoveKeyword = (kwToRemove) => {
    const updated = keywords.filter(k => k !== kwToRemove)
    if (onUpdate) onUpdate(paper.id, { keywords: updated })
  }

  const handleSaveMemo = () => {
    if (onUpdate) onUpdate(paper.id, { memo })
    setMemoSaved(true)
    setTimeout(() => setMemoSaved(false), 2500)
  }

  return (
    <div className="card">
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem', marginBottom: '1rem' }}>
        <div className="stat-icon green" style={{ marginTop: 2, flexShrink: 0 }}>
          <BookOpen size={18} />
        </div>
        <div>
          <div style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--color-text-primary)' }}>
            {paper.title}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: 2 }}>
            {paper.author || '저자 미상'} {paper.year && `(${paper.year})`}
          </div>
        </div>
      </div>

      <div style={{ background: 'var(--color-bg-secondary)', padding: '1rem', borderRadius: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
          <Tag size={15} color="var(--color-primary)" />
          <strong style={{ fontSize: '0.85rem' }}>주제어 (키워드)</strong>
        </div>
        
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '1rem' }}>
          {keywords.length === 0 ? (
            <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>등록된 주제어가 없습니다. 직접 추가해 주세요.</span>
          ) : (
            keywords.map((kw, i) => (
              <div key={i} className="badge badge-primary" style={{ display: 'flex', alignItems: 'center', gap: '4px', textTransform: 'none', padding: '0.3rem 0.6rem' }}>
                <span style={{fontSize: '0.75rem'}}>{kw}</span>
                <button 
                  onClick={() => handleRemoveKeyword(kw)} 
                  style={{ background: 'none', border: 'none', color: 'inherit', display: 'flex', cursor: 'pointer', padding: 0, marginLeft: '2px', opacity: 0.7 }}
                >
                  <X size={12} />
                </button>
              </div>
            ))
          )}
        </div>
        
        <form onSubmit={handleAddKeyword} style={{ display: 'flex', gap: '0.5rem' }}>
          <input 
            type="text" 
            value={newKeyword} 
            onChange={e => setNewKeyword(e.target.value)} 
            placeholder="새 주제어를 입력하고 엔터를 누르세요..." 
            style={{ flex: 1, padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid var(--color-border)', fontSize: '0.8rem', background: '#fff' }}
          />
          <button type="submit" className="upload-btn" style={{ padding: '0 1rem', fontSize: '0.8rem' }}>
            <Plus size={15} style={{marginRight: 4}} /> 추가
          </button>
        </form>
      </div>

      {paper.summary && (
        <div style={{ background: 'var(--color-bg-secondary)', padding: '1rem', borderRadius: '8px', marginTop: '1rem', borderLeft: '4px solid var(--color-primary)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <BookOpen size={15} color="var(--color-primary)" />
            <strong style={{ fontSize: '0.85rem' }}>AI 논문 요약</strong>
          </div>
          <p style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
            {paper.summary}
          </p>
        </div>
      )}

      <div style={{ background: 'var(--color-bg-secondary)', padding: '1rem', borderRadius: '8px', marginTop: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
          <Edit3 size={15} color="var(--color-primary)" />
          <strong style={{ fontSize: '0.85rem' }}>논문 메모</strong>
        </div>
        <textarea 
          value={memo}
          onChange={e => setMemo(e.target.value)}
          placeholder="이 논문에 대한 자유로운 아이디어나 코멘트를 기록해 보세요..."
          style={{ width: '100%', minHeight: '80px', padding: '0.75rem', borderRadius: '6px', border: '1px solid var(--color-border)', fontSize: '0.85rem', resize: 'vertical', fontFamily: 'inherit', background: '#fff' }}
        />
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem', alignItems: 'center' }}>
          <span style={{ marginRight: '0.75rem', fontSize: '0.75rem', color: memoSaved ? 'var(--color-success, #22c55e)' : 'var(--color-text-muted)' }}>
            {memoSaved ? '✓ 저장되었습니다!' : paper.memo === memo ? '최신 상태' : '저장되지 않은 변경사항 있음'}
          </span>
          <button
            onClick={handleSaveMemo}
            className="upload-btn"
            style={{
              padding: '0.4rem 1rem',
              fontSize: '0.8rem',
              opacity: (!memoSaved && paper.memo === memo) ? 0.7 : 1,
              background: memoSaved ? 'linear-gradient(135deg, #22c55e, #16a34a)' : undefined,
              transition: 'all 0.3s ease',
            }}
          >
            {memoSaved
              ? <><CheckCircle2 size={14} style={{marginRight: 4}} /> 저장완료</>
              : <><Save size={14} style={{marginRight: 4}} /> 메모 저장</>
            }
          </button>
        </div>
      </div>
    </div>
  )
}

export default function SummaryPage({ papers = [], onUpdate }) {
  return (
    <div className="animate-fade-up">
      <div className="page-header">
        <h1 className="page-title">📝 서머리</h1>
        <p className="page-subtitle">논문별 핵심 키워드(주제어)를 확인하고 관리하세요.</p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        {papers.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon"><CloudOff size={28} /></div>
            <div className="empty-state-title">분석된 서머리가 없습니다</div>
            <div className="empty-state-desc">먼저 검색 및 업로드 탭에서 논문을 등록해주세요.</div>
          </div>
        ) : (
          papers.map(paper => (
            <SummaryCard key={paper.id} paper={paper} onUpdate={onUpdate} />
          ))
        )}
      </div>
    </div>
  )
}
