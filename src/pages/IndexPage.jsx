import { useState } from 'react'
import { List, Download, CloudOff, Edit2, Check, X, Trash2 } from 'lucide-react'

export default function IndexPage({ papers = [], onUpdate, onRemove }) {
  const [editingId, setEditingId] = useState(null)
  const [editForm, setEditForm] = useState({})

  const startEdit = (b) => {
    setEditingId(b.id)
    setEditForm({
      author: b.author || '',
      year: b.year || '',
      title: b.title || '',
      university: b.university || '',
      department: b.department || '',
      degree: b.degree || '',
      advisor: b.advisor || '',
      keywords: b.keywords || []
    })
  }

  const cancelEdit = () => {
    setEditingId(null)
  }

  const saveEdit = (id) => {
    if (onUpdate) onUpdate(id, editForm)
    setEditingId(null)
  }
  return (
    <div className="animate-fade-up">
      <div className="page-header">
        <h1 className="page-title">📋 인덱스</h1>
        <p className="page-subtitle">수집된 논문의 서지정보를 목록화하여 관리합니다.</p>
      </div>

      <div className="section-header">
        <div className="section-title">
          <List size={16} />
          서지정보 목록
          <span className="badge badge-primary" style={{ marginLeft: 4 }}>{papers.length}</span>
        </div>
        <button
          className="upload-btn"
          style={{ fontSize: '0.78rem', padding: '0.45rem 1rem' }}
        >
          <Download size={13} />
          CSV 내보내기
        </button>
      </div>

      <div className="table-wrap">
        {papers.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon"><CloudOff size={28} /></div>
            <div className="empty-state-title">서지정보가 없습니다</div>
            <div className="empty-state-desc">먼저 업로드 탭에서 논문을 등록해주세요.</div>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>저자</th>
                <th>연도</th>
                <th>논문 제목</th>
                <th>대학</th>
                <th>학과/전공</th>
                <th>주제어</th>
                <th>학위</th>
                <th>지도교수</th>
                <th>관리</th>
              </tr>
            </thead>
            <tbody>
              {papers.map((b, idx) => (
                <tr key={b.id}>
                  <td style={{ color: 'var(--color-text-muted)', fontWeight: 600, fontSize: '0.78rem' }}>
                    {String(idx + 1).padStart(2, '0')}
                  </td>
                  {editingId === b.id ? (
                    <>
                      <td><input value={editForm.author} onChange={e => setEditForm({...editForm, author: e.target.value})} style={{width: '60px'}} /></td>
                      <td><input value={editForm.year} onChange={e => setEditForm({...editForm, year: e.target.value})} style={{width: '50px'}} /></td>
                      <td><input value={editForm.title} onChange={e => setEditForm({...editForm, title: e.target.value})} style={{width: '100%', minWidth: '150px'}} /></td>
                      <td><input value={editForm.university} onChange={e => setEditForm({...editForm, university: e.target.value})} style={{width: '80px'}} /></td>
                      <td><input value={editForm.department} onChange={e => setEditForm({...editForm, department: e.target.value})} style={{width: '80px'}} /></td>
                      <td><input value={(editForm.keywords || []).join(', ')} onChange={e => setEditForm({...editForm, keywords: e.target.value.split(',').map(k=>k.trim()).filter(k=>k)})} style={{width: '100px'}} placeholder="쉼표로 구분" /></td>
                      <td>
                        <select value={editForm.degree} onChange={e => setEditForm({...editForm, degree: e.target.value})}>
                          <option value="">선택</option>
                          <option value="박사">박사</option>
                          <option value="석사">석사</option>
                          <option value="학사">학사</option>
                        </select>
                      </td>
                      <td><input value={editForm.advisor} onChange={e => setEditForm({...editForm, advisor: e.target.value})} style={{width: '60px'}} /></td>
                      <td>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button className="btn-icon" style={{color: 'var(--color-success)'}} onClick={() => saveEdit(b.id)} title="저장"><Check size={15} /></button>
                          <button className="btn-icon" onClick={cancelEdit} title="취소"><X size={15} /></button>
                        </div>
                      </td>
                    </>
                  ) : (
                    <>
                      <td style={{ fontWeight: 500 }}>{b.author || '—'}</td>
                      <td>{b.year || '—'}</td>
                      <td><div className="td-title">{b.title}</div></td>
                      <td>{b.university || '—'}</td>
                      <td style={{ color: 'var(--color-text-secondary)' }}>{b.department || '—'}</td>
                      <td style={{ color: 'var(--color-primary)', fontSize: '0.75rem', maxWidth: '150px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={b.keywords?.join(', ')}>
                        {b.keywords && b.keywords.length > 0 ? b.keywords.join(', ') : '—'}
                      </td>
                      <td>
                        {b.degree ? (
                          <span className={`badge ${b.degree === '박사' ? 'badge-primary' : 'badge-muted'}`}>{b.degree}</span>
                        ) : '—'}
                      </td>
                      <td style={{ color: 'var(--color-text-muted)' }}>{b.advisor || '—'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button className="btn-icon" onClick={() => startEdit(b)} title="수정"><Edit2 size={15} /></button>
                          {onRemove && (
                            <button className="btn-icon" onClick={() => onRemove(b.id)} title="삭제"><Trash2 size={15} /></button>
                          )}
                        </div>
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
