import { useState } from 'react'
import { BookMarked, LogIn } from 'lucide-react'

export default function LoginPage({ onLogin }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = (e) => {
    e.preventDefault()
    setIsSubmitting(true)
    // 0.5초 대기 후 로그인 처리 (UX를 위한 약간의 지연)
    setTimeout(() => {
      onLogin()
    }, 500)
  }

  return (
    <div className="login-screen">
      <div className="login-container animate-fade-up">
        <div className="login-header">
          <div className="login-logo-icon">
            <BookMarked size={28} />
          </div>
          <h1 className="login-title">DegreeHelper</h1>
          <p className="login-subtitle">스마트 논문 아카이빙 솔루션</p>
        </div>

        <form onSubmit={handleSubmit} className="login-form">
          <div className="login-input-group">
            <label>이메일</label>
            <input 
              type="email" 
              placeholder="example@university.edu" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="login-input-group">
            <label>비밀번호</label>
            <input 
              type="password" 
              placeholder="••••••••" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button 
            type="submit" 
            className="login-btn"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <span className="login-btn-loading">로그인 중...</span>
            ) : (
              <>
                로그인 <LogIn size={16} />
              </>
            )}
          </button>
        </form>

        <div className="login-footer">
          계정이 없으신가요? <span>회원가입 하기 (준비 중)</span>
        </div>
      </div>
    </div>
  )
}
