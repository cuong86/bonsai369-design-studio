import { useState, useCallback } from 'react'

const API_KEY_STORAGE_KEY = 'bonsai369_gemini_api_key'

export function getStoredApiKey(): string {
  if (typeof window !== 'undefined') {
    return localStorage.getItem(API_KEY_STORAGE_KEY) || ''
  }
  return ''
}

export function setStoredApiKey(key: string): void {
  if (typeof window !== 'undefined') {
    if (key) localStorage.setItem(API_KEY_STORAGE_KEY, key)
    else localStorage.removeItem(API_KEY_STORAGE_KEY)
  }
}

export function validateApiKeyFormat(key: string): string | null {
  if (!key.trim()) return null
  if (!key.startsWith('AIza')) return 'API Key phải bắt đầu bằng "AIza"'
  if (key.length < 35) return 'API Key có vẻ quá ngắn'
  return null
}

export function AdminPage() {
  const [apiKey, setApiKey] = useState(() => getStoredApiKey())
  const [showKey, setShowKey] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSave = useCallback(() => {
    const err = validateApiKeyFormat(apiKey)
    if (err) {
      setError(err)
      return
    }
    setStoredApiKey(apiKey)
    setError(null)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }, [apiKey])

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setApiKey(e.target.value)
    if (error) setError(null)
  }, [error])

  const maskApiKey = (key: string): string => {
    if (!key) return ''
    if (key.length <= 8) return '•'.repeat(key.length)
    return key.slice(0, 4) + '•'.repeat(key.length - 8) + key.slice(-4)
  }

  return (
    <div className="admin-page">
      <header className="admin-header">
        <h1>🔐 Bonsai369 Admin</h1>
        <a href="/" className="btn-back">← Quay lại Studio</a>
      </header>

      <main className="admin-main">
        <section className="admin-section">
          <h2>Quản lý Gemini API Key</h2>
          <p className="admin-note">
            Key này sẽ được dùng <strong>mặc định</strong> cho toàn bộ ứng dụng. 
            Chỉ cần nhập một lần và lưu — không cần thay đổi trừ khi key hết hạn.
          </p>

          <div className="admin-input-group">
            <label htmlFor="adminApiKey">Gemini API Key</label>
            <div className="api-key-input-wrapper">
              <input
                id="adminApiKey"
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={handleChange}
                placeholder="AIzaSy..."
                autoComplete="off"
                aria-describedby="adminApiKeyHelp"
              />
              <button
                type="button"
                className="btn-toggle-visibility"
                onClick={() => setShowKey(!showKey)}
                aria-label={showKey ? 'Ẩn key' : 'Hiện key'}
              >
                {showKey ? '🙈' : '👁️'}
              </button>
            </div>
            <span id="adminApiKeyHelp" className="hint">
              {apiKey && !error ? `Đã lưu: ${maskApiKey(apiKey)}` : 'Key bắt đầu bằng AIza...'}
            </span>
            {error && <span className="input-error">{error}</span>}
          </div>

          <div className="admin-actions">
            <button className="btn-save" onClick={handleSave} disabled={!apiKey.trim()}>
              {saved ? '✅ Đã lưu' : '💾 Lưu API Key'}
            </button>
          </div>

          <div className="admin-info">
            <h3>Hướng dẫn lấy API Key</h3>
            <ol>
              <li>Truy cập <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a></li>
              <li>Đăng nhập tài khoản Google</li>
              <li>Tạo API Key mới (Create API Key)</li>
              <li>Copy key và dán vào ô trên</li>
            </ol>
            <p>Key được lưu trong <strong>localStorage</strong> của trình duyệt — giữ nguyên vĩnh viễn cho đến khi bạn vào trang này thay đổi.</p>
          </div>
        </section>
      </main>

      <footer className="admin-footer">
        <p>Bonsai369 Design Studio — Admin Panel</p>
      </footer>
    </div>
  )
}

export default AdminPage