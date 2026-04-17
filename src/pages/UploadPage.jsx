import { useState, useRef, useCallback } from 'react'
import {
  Upload, FileText, Trash2, Eye, CheckCircle2, Clock,
  AlertCircle, X, Loader2, BookOpen, User, Calendar,
  MapPin, GraduationCap, BookMarked, Hash,
} from 'lucide-react'
import { extractTextFromPdf, extractWithGeminiText, extractWithGeminiVision, parseBibliography } from '../utils/parsePdf'
import { upload } from '@vercel/blob/client'



const StatusBadge = ({ status }) => {
  const map = {
    done:       { label: '완료',   className: 'badge badge-success', icon: <CheckCircle2 size={11} /> },
    processing: { label: '분석 중', className: 'badge badge-warning', icon: <Clock size={11} /> },
    error:      { label: '오류',   className: 'badge', icon: <AlertCircle size={11} /> },
  }
  const s = map[status] || map.done
  return (
    <span className={s.className} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      {s.icon} {s.label}
    </span>
  )
}

// ── 서지정보 입력 필드 컴포넌트 ────────────────────────────────────────────
function FieldRow({ icon: Icon, label, value, onChange, placeholder, required }) {
  return (
    <div className="bib-field-row">
      <label className="bib-field-label">
        <Icon size={13} />
        {label}
        {required && <span style={{ color: 'var(--color-error)' }}>*</span>}
      </label>
      <input
        className="bib-field-input"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </div>
  )
}

// ── 서지정보 확인/수정 모달 ────────────────────────────────────────────────
function BibModal({ file, initialData, onConfirm, onCancel, isUploading }) {
  const [form, setForm] = useState({
    title:      initialData.title      || '',
    author:     initialData.author     || '',
    year:       initialData.year       || '',
    university: initialData.university || '',
    department: initialData.department || '',
    degree:     initialData.degree     || '',
    advisor:    initialData.advisor    || '',
    keywords:   initialData.keywords   || [],
    summary:    initialData.summary    || '',
  })

  const set = (key) => (val) => setForm(prev => ({ ...prev, [key]: val }))

  const handleConfirm = () => {
    if (!form.title.trim()) { alert('논문 제목을 입력해 주세요.'); return }
    onConfirm(form)
  }

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-box" onClick={e => e.stopPropagation()}>
        {/* 헤더 */}
        <div className="modal-header">
          <div className="modal-title-wrap">
            <div className="modal-icon-badge">
              <BookOpen size={18} />
            </div>
            <div>
              <div className="modal-title">서지정보 확인</div>
              <div className="modal-subtitle">
                PDF에서 자동으로 추출한 정보입니다. 내용을 확인하고 수정해 주세요.
              </div>
            </div>
          </div>
          <button className="modal-close" onClick={onCancel}><X size={18} /></button>
        </div>

        {/* 파일 정보 칩 */}
        <div className="modal-file-chip">
          <FileText size={13} />
          {file.name}
          <span className="modal-file-size">
            ({(file.size / 1024 / 1024).toFixed(1)} MB)
          </span>
        </div>

        {/* 입력 필드 */}
        <div className="bib-fields">
          <FieldRow icon={BookMarked} label="논문 제목" value={form.title}      onChange={set('title')}      placeholder="논문 제목을 입력하세요" required />
          <div className="bib-field-row-2col">
            <FieldRow icon={User}          label="저자"     value={form.author}     onChange={set('author')}     placeholder="저자명" />
            <FieldRow icon={Calendar}      label="연도"     value={form.year}       onChange={set('year')}       placeholder="예: 2024" />
          </div>
          <div className="bib-field-row-2col">
            <FieldRow icon={MapPin}        label="대학교"   value={form.university} onChange={set('university')} placeholder="예: 서울대학교" />
            <FieldRow icon={Hash}          label="학과/전공" value={form.department} onChange={set('department')} placeholder="예: 교육학과" />
          </div>
          <div className="bib-field-row-2col">
            <div className="bib-field-row">
              <label className="bib-field-label"><GraduationCap size={13} />학위 구분</label>
              <select
                className="bib-field-input"
                value={form.degree}
                onChange={e => set('degree')(e.target.value)}
              >
                <option value="">선택</option>
                <option value="박사">박사</option>
                <option value="석사">석사</option>
                <option value="학사">학사</option>
              </select>
            </div>
            <FieldRow icon={User} label="지도교수" value={form.advisor} onChange={set('advisor')} placeholder="지도교수 성명" />
          </div>
        </div>

        {/* 자동 추출된 추가 정보 (키워드/요약) */}
        {(form.keywords?.length > 0 || form.summary) && (
          <div style={{ marginTop: '1rem', padding: '0.75rem', background: 'var(--color-bg-secondary)', borderRadius: '8px', border: '1px solid var(--color-border)' }}>
            {form.keywords?.length > 0 && (
              <div style={{ marginBottom: '0.5rem' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-primary)', display: 'flex', alignItems: 'center', gap: 4, marginBottom: 4 }}>
                  <Hash size={12} /> 자동 추출 키워드
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {form.keywords.map((kw, i) => (
                    <span key={i} className="badge badge-primary" style={{ fontSize: '0.7rem', padding: '2px 6px' }}>{kw}</span>
                  ))}
                </div>
              </div>
            )}
            {form.summary && (
              <div>
                <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-primary)', display: 'flex', alignItems: 'center', gap: 4, marginBottom: 4 }}>
                  <FileText size={12} /> 논문 요약 (AI)
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', lineHeight: 1.4 }}>
                  {form.summary}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 버튼 */}
        <div className="modal-footer">
          <button className="modal-btn-cancel" onClick={onCancel} disabled={isUploading}>취소</button>
          <button className="modal-btn-confirm" onClick={handleConfirm} disabled={isUploading}>
            {isUploading ? (
              <>
                <Loader2 size={15} className="spin" />
                업로드 중...
              </>
            ) : (
              <>
                <CheckCircle2 size={15} />
                저장하기
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── 메인 UploadPage ────────────────────────────────────────────────────────
export default function UploadPage({ papers, onAdd, onRemove, showToast }) {
  const [dragOver, setDragOver]   = useState(false)
  const [parsing, setParsing]     = useState(false)   // 파싱 중 로딩
  const [isUploading, setIsUploading] = useState(false) // Blob 업로드 중 로딩
  const [parseError, setParseError] = useState('')    // 오류 메시지
  const [modal, setModal]         = useState(null)    // { file, parsedData }
  const fileInputRef = useRef(null)

  // ── PDF 파싱 후 모달 열기 ────────────────────────────────────────
  const processFiles = useCallback(async (files) => {
    const pdfs = Array.from(files).filter(f => f.type === 'application/pdf')
    if (!pdfs.length) return

    for (const file of pdfs) {
      setParsing(true)
      setParseError('')
      let parsed = {}
      try {
        // 1순위: 표지를 이미지로 변환하여 Vision API로 분석 (가장 정확함)
        parsed = await extractWithGeminiVision(file)
      } catch (visionErr) {
        console.warn('Vision 추출 실패, 텍스트 기반으로 전환:', visionErr)
        try {
          // 2순위: 텍스트 추출 후 Gemini Text API로 분석
          const { fullText } = await extractTextFromPdf(file)
          try {
            parsed = await extractWithGeminiText(fullText)
          } catch (geminiErr) {
            console.warn('Gemini 텍스트 추출 실패, 정규식으로 대체:', geminiErr)
            setParseError(`[장애 추적] Vision: ${visionErr.message} / Text: ${geminiErr.message}`)
            // 3순위: 정규식 fallback
            parsed = parseBibliography(fullText)
          }
        } catch (err) {
          console.error('PDF 텍스트 추출 완전 실패:', err)
          setParseError(`[장애 추적] PDF 파싱 자체 실패: ${err.message}`)
        }
      }
      setParsing(false)
      if (showToast && !parseError) showToast('서지정보 분석이 완료되었습니다.')
      await new Promise((resolve) => {
        setModal({ file, parsedData: parsed, resolve })
      })
    }
  }, [])

  // ── 모달 확인 → Vercel Blob 업로드 → 목록에 추가 ─────────────────
  const handleConfirm = async (formData) => {
    const { file } = modal
    setIsUploading(true)
    
    try {
      // 1. Vercel Blob에 파일 업로드
      // upload 함수는 내부적으로 handleUploadUrl(/api/upload)를 호출하여 토큰을 가져옵니다.
      const newBlob = await upload(file.name, file, {
        access: 'public',
        handleUploadUrl: '/api/upload',
      })

      if (!newBlob || !newBlob.url) {
        throw new Error('업로드 후 파일 URL을 받을 수 없습니다.')
      }

      // 2. 업로드 완료 후 데이터 저장
      const newPaper = {
        id:         Date.now(),
        ...formData,
        fileName:   file.name,
        size:       (file.size / 1024 / 1024).toFixed(1) + ' MB',
        status:     'done',
        pdfUrl:     newBlob.url, // 클라우드 주소 저장
        uploadedAt: new Date().toISOString().slice(0, 10),
      }
      onAdd(newPaper)
      if (showToast) showToast('논문이 성공적으로 등록되었습니다.', 'success')
      modal.resolve()
      setModal(null)
    } catch (err) {
      console.error('Blob upload error:', err)
      // 서버에서 전달한 에러 메시지가 있으면 표시, 없으면 기본 메시지
      const errMsg = err.message || '알 수 없는 오류가 발생했습니다.'
      alert(`[업로드 오류] 파일을 클라우드에 저장하지 못했습니다.\n원인: ${errMsg}\n\n※ 배포 환경인 경우 Vercel에 BLOB_READ_WRITE_TOKEN 설정이 되어 있는지 확인해 주세요.`)
    } finally {
      setIsUploading(false)
    }
  }

  const handleCancel = () => {
    modal?.resolve()
    setModal(null)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setDragOver(false)
    processFiles(e.dataTransfer.files)
  }

  const handleDelete = (id) => {
    if (window.confirm('이 논문을 목록에서 삭제하시겠습니까?')) {
      onRemove(id)
      if (showToast) showToast('논문이 삭제되었습니다.')
    }
  }

  return (
    <div className="animate-fade-up">
      {/* 페이지 헤더 */}
      <div className="page-header">
        <h1 className="page-title">📂 논문 업로드</h1>
        <p className="page-subtitle">PDF 논문 파일을 업로드하면 서지정보를 자동으로 추출해 드립니다.</p>
      </div>

      {/* 스탯 바 */}
      <div className="stats-bar">
        <div className="stat-card">
          <div className="stat-icon green"><FileText size={20} /></div>
          <div>
            <div className="stat-value">{papers.length}</div>
            <div className="stat-label">총 논문 수</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon teal"><CheckCircle2 size={20} /></div>
          <div>
            <div className="stat-value">{papers.filter(p => p.status === 'done').length}</div>
            <div className="stat-label">분석 완료</div>
          </div>
        </div>
      </div>


      {/* 드래그 앤 드롭 업로드 영역 */}
      <div
        id="upload-drop-zone"
        className={`upload-zone${dragOver ? ' drag-over' : ''}${parsing ? ' uploading' : ''}`}
        onClick={() => !parsing && fileInputRef.current?.click()}
        onDragOver={e => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        style={{ marginBottom: '1.75rem' }}
      >
        <div className="upload-icon-wrap">
          {parsing ? <Loader2 className="spin" /> : <Upload />}
        </div>
        <div className="upload-title">
          {parsing
            ? 'PDF에서 서지정보를 추출하는 중...'
            : dragOver
              ? '여기에 놓으세요!'
              : '논문 PDF 파일을 드래그하거나 클릭하여 업로드'}
        </div>
        <p className="upload-desc">
          {parsing
            ? '잠시만 기다려 주세요.'
            : <>PDF 형식의 논문 파일을 지원합니다.<br />업로드 후 서지정보를 자동으로 추출해 확인할 수 있습니다.</>
          }
        </p>
        {!parsing && (
          <>
            <button
              className="upload-btn"
              onClick={e => { e.stopPropagation(); fileInputRef.current?.click() }}
            >
              <Upload size={15} />
              파일 선택
            </button>
            <p className="upload-hint">지원 형식: PDF · 최대 파일 크기: 50MB</p>
            {parseError && (
              <p style={{ color: 'var(--color-error)', fontSize: '0.8rem', marginTop: '0.5rem' }}>
                <AlertCircle size={12} style={{ display: 'inline', marginRight: 4 }} />
                {parseError}
              </p>
            )}
          </>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf"
          multiple
          style={{ display: 'none' }}
          onChange={e => { processFiles(e.target.files); e.target.value = '' }}
        />
      </div>

      {/* 논문 목록 테이블 */}
      <div className="section-header">
        <div className="section-title">
          <FileText size={16} />
          보관된 논문
          <span className="badge badge-primary" style={{ marginLeft: 4 }}>{papers.length}</span>
        </div>
      </div>

      <div className="table-wrap">
        {papers.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon"><FileText size={28} /></div>
            <div className="empty-state-title">아직 업로드된 논문이 없습니다</div>
            <div className="empty-state-desc">위 영역에 PDF 파일을 드래그하거나 클릭하여 첫 번째 논문을 추가해보세요.</div>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>논문 제목</th>
                <th>저자</th>
                <th>연도</th>
                <th>대학교</th>
                <th>학과</th>
                <th>학위</th>
                <th>상태</th>
                <th>업로드일</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {papers.map((paper, idx) => (
                <tr key={paper.id} className="animate-slide-in">
                  <td style={{ color: 'var(--color-text-muted)', fontWeight: 600, fontSize: '0.78rem' }}>
                    {String(idx + 1).padStart(2, '0')}
                  </td>
                  <td>
                    <div className="td-title">
                      {paper.title}
                      <small>{paper.fileName}</small>
                    </div>
                  </td>
                  <td>{paper.author || '—'}</td>
                  <td>{paper.year || '—'}</td>
                  <td>{paper.university || '—'}</td>
                  <td style={{ color: 'var(--color-text-secondary)' }}>{paper.department || '—'}</td>
                  <td>
                    {paper.degree
                      ? <span className={`badge ${paper.degree === '박사' ? 'badge-primary' : 'badge-muted'}`}>{paper.degree}</span>
                      : '—'}
                  </td>
                  <td><StatusBadge status={paper.status} /></td>
                  <td style={{ color: 'var(--color-text-muted)' }}>{paper.uploadedAt}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 4 }}>
                      {paper.pdfUrl ? (
                        <a 
                          href={paper.pdfUrl} 
                          target="_blank" 
                          rel="noopener noreferrer" 
                          className="btn-icon" 
                          title="보기"
                          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                        >
                          <Eye size={15} />
                        </a>
                      ) : (
                        <button className="btn-icon" title="보기" disabled><Eye size={15} /></button>
                      )}
                      <button className="btn-icon" title="삭제" onClick={() => handleDelete(paper.id)}>
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* 서지정보 확인 모달 */}
      {modal && (
        <BibModal
          file={modal.file}
          initialData={modal.parsedData}
          onConfirm={handleConfirm}
          onCancel={handleCancel}
          isUploading={isUploading}
        />
      )}
    </div>
  )
}
