import { useState, useEffect } from 'react'
import { Routes, Route, NavLink } from 'react-router-dom'
import LoginPage from './pages/LoginPage'
import { Upload, BookOpen, List, BookMarked, DoorOpen, CheckCircle, AlertCircle } from 'lucide-react'
import UploadPage from './pages/UploadPage'
import SummaryPage from './pages/SummaryPage'
import IndexPage from './pages/IndexPage'
import SearchPage from './pages/SearchPage'

const navItems = [
  { to: '/', icon: Upload, label: '업로드', sub: '논문 파일 관리' },
  { to: '/search', icon: BookOpen, label: '서지검색', sub: '논문 서지정보 검색' },
  { to: '/summary', icon: BookOpen, label: '서머리', sub: '키워드 & 핵심 문장' },
  { to: '/index', icon: List, label: '인덱스', sub: '서지정보 목록' },
]

function Sidebar({ onLogout }) {
  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <div className="sidebar-logo-icon">
          <BookMarked size={18} />
        </div>
        <div>
          <div className="sidebar-logo-text">DegreeHelper</div>
          <div className="sidebar-logo-sub">논문 아카이빙 서비스</div>
        </div>
      </div>

      <nav className="sidebar-nav">
        <div className="sidebar-nav-label">메뉴</div>
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
          >
            <Icon size={17} className="nav-link-icon" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <button className="nav-link logout-link" onClick={onLogout} style={{ width: '100%', marginBottom: '1rem' }}>
          <DoorOpen size={17} className="nav-link-icon" />
          로그아웃
        </button>
        © 2026 DegreeHelper
      </div>
    </aside>
  )
}

export default function App() {
  const [toast, setToast] = useState(null)
  const showToast = (message, type = 'success') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3000)
  }

  const [isLoggedIn, setIsLoggedIn] = useState(() => {
    return localStorage.getItem('degreehelper_is_logged_in') === 'true'
  })

  // 로컬스토리지에서 초기값 불러오기
  const [papers, setPapers] = useState(() => {
    const saved = localStorage.getItem('degreehelper_papers')
    if (saved) {
      try { return JSON.parse(saved) } catch (e) { return [] }
    }
    return []
  })

  // papers 변경 시 로컬스토리지 자동 저장
  useEffect(() => {
    localStorage.setItem('degreehelper_papers', JSON.stringify(papers))
  }, [papers])

  const addPaper = (paper) => setPapers(prev => [paper, ...prev])
  const removePaper = (id) => setPapers(prev => prev.filter(p => p.id !== id))
  const updatePaper = (id, updatedData) => {
    setPapers(prev => prev.map(p => p.id === id ? { ...p, ...updatedData } : p))
  }

  const login = () => {
    localStorage.setItem('degreehelper_is_logged_in', 'true')
    setIsLoggedIn(true)
  }

  const logout = () => {
    localStorage.removeItem('degreehelper_is_logged_in')
    setIsLoggedIn(false)
  }

  if (!isLoggedIn) {
    return <LoginPage onLogin={login} />
  }

  return (
    <div className="app-shell">
      <Sidebar onLogout={logout} />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<UploadPage papers={papers} onAdd={addPaper} onRemove={removePaper} showToast={showToast} />} />
          <Route path="/search" element={<SearchPage papers={papers} onAdd={addPaper} showToast={showToast} />} />
          <Route path="/summary" element={<SummaryPage papers={papers} onUpdate={updatePaper} showToast={showToast} />} />
          <Route path="/index" element={<IndexPage papers={papers} onUpdate={updatePaper} onRemove={removePaper} showToast={showToast} />} />
        </Routes>
      </main>

      {/* Toast Notification */}
      {toast && (
        <div className={`toast-container animate-slide-in ${toast.type}`}>
          {toast.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  )
}
