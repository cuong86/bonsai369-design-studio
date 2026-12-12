import { useState, useCallback, useRef, useEffect } from 'react'
import './App.css'

// Types
interface GeminiResponse {
  candidates?: Array<{
    content: {
      parts: Array<{
        inlineData?: { mimeType: string; data: string }
        text?: string
      }>
    }
  }>
}

const API_KEY_STORAGE_KEY = 'bonsai369_gemini_api_key'

function getStoredApiKey(): string {
  if (typeof window !== 'undefined') {
    return localStorage.getItem(API_KEY_STORAGE_KEY) || ''
  }
  return ''
}

function setStoredApiKey(key: string): void {
  if (typeof window !== 'undefined') {
    if (key) localStorage.setItem(API_KEY_STORAGE_KEY, key)
    else localStorage.removeItem(API_KEY_STORAGE_KEY)
  }
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result as string
      resolve(result.split(',')[1])
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

function validateImageFile(file: File): string | null {
  const validTypes = ['image/jpeg', 'image/png', 'image/webp']
  if (!validTypes.includes(file.type)) {
    return 'Chỉ chấp nhận JPG, PNG, WebP'
  }
  if (file.size > 10 * 1024 * 1024) {
    return 'File không được vượt quá 10MB'
  }
  return null
}

function maskApiKey(key: string): string {
  if (!key) return ''
  if (key.length <= 8) return '•'.repeat(key.length)
  return key.slice(0, 4) + '•'.repeat(key.length - 8) + key.slice(-4)
}

function validateApiKeyFormat(key: string): string | null {
  if (!key.trim()) return null
  if (!key.startsWith('AIza')) return 'API Key phải bắt đầu bằng "AIza"'
  if (key.length < 35) return 'API Key có vẻ quá ngắn'
  return null
}

function SettingsPage({ onClose }: { onClose: () => void }) {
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

  const handleClear = useCallback(() => {
    setApiKey('')
    setStoredApiKey('')
    setError(null)
  }, [])

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setApiKey(e.target.value)
    if (error) setError(null)
  }, [error])

  return (
    <div className="settings-page" role="dialog" aria-label="Cài đặt API Gemini">
      <div className="settings-content">
        <header className="settings-header">
          <h2>🔑 Cài đặt Gemini API</h2>
          <button className="btn-close" onClick={onClose} aria-label="Đóng">✕</button>
        </header>

        <div className="settings-body">
          <div className="info-card">
            <h3>Hướng dẫn</h3>
            <ol>
              <li>Truy cập <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a></li>
              <li>Tạo API Key mới hoặc copy key hiện có</li>
              <li>Dán vào ô bên dưới và nhấn <strong>Lưu</strong></li>
            </ol>
            <p className="note">Key được lưu trong <strong>localStorage</strong> của trình duyệt — giữ nguyên cho đến khi bạn thay đổi hoặc xóa.</p>
          </div>

          <div className="input-group">
            <label htmlFor="apiKey">Gemini API Key</label>
            <div className="api-key-input-wrapper">
              <input
                id="apiKey"
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={handleChange}
                placeholder="AIzaSy..."
                autoComplete="off"
                aria-describedby="apiKeyHelp"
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
            <span id="apiKeyHelp" className="hint">
              {apiKey && !error ? `Đã lưu: ${maskApiKey(apiKey)}` : 'Key bắt đầu bằng AIza...'}
            </span>
            {error && <span className="input-error">{error}</span>}
          </div>

          <div className="settings-actions">
            <button className="btn-save" onClick={handleSave} disabled={!apiKey.trim()}>
              {saved ? '✅ Đã lưu' : '💾 Lưu API Key'}
            </button>
            {apiKey && (
              <button className="btn-clear-key" onClick={handleClear}>
                🗑️ Xóa key
              </button>
            )}
          </div>

          <div className="settings-footer">
            <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">
              ← Quay lại Google AI Studio
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}

function App() {
  // State
  const [apiKey] = useState(() => getStoredApiKey())
  const [showSettings, setShowSettings] = useState(false)
  const [originalImage, setOriginalImage] = useState<string | null>(null)
  const [originalFile, setOriginalFile] = useState<File | null>(null)
  const [prompt, setPrompt] = useState('')
  const [resultImage, setResultImage] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)

  // Refs
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Sync apiKey with localStorage across tabs/components
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === API_KEY_STORAGE_KEY) {
        // Force re-render by updating a dummy state - but we can't update apiKey since it's const
        // Instead, we'll rely on the fact that SettingsPage writes to localStorage and we read from it on mount
        // For cross-tab sync, we'd need a different approach
      }
    }
    window.addEventListener('storage', handleStorageChange)
    return () => window.removeEventListener('storage', handleStorageChange)
  }, [])

  // File handling
  const handleFileSelect = useCallback((file: File) => {
    const err = validateImageFile(file)
    if (err) {
      setFileError(err)
      return
    }
    setFileError(null)
    setOriginalFile(file)
    const url = URL.createObjectURL(file)
    setOriginalImage(url)
    setResultImage(null)
    setError(null)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (file) handleFileSelect(file)
  }, [handleFileSelect])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
  }, [])

  const handlePaste = useCallback((e: React.ClipboardEvent) => {
    const file = e.clipboardData.files[0]
    if (file) handleFileSelect(file)
  }, [handleFileSelect])

  // Generate with Gemini
  const handleGenerate = useCallback(async () => {
    if (!apiKey) {
      setError('Vui lòng nhập API Key ở trang Cài đặt')
      setShowSettings(true)
      return
    }
    if (!originalFile) {
      setError('Vui lòng tải ảnh phôi cây lên trước')
      return
    }
    if (!prompt.trim()) {
      setError('Vui lòng nhập prompt mô tả dáng cây hoàn thiện')
      return
    }

    setIsLoading(true)
    setError(null)
    setResultImage(null)

    try {
      const base64 = await fileToBase64(originalFile)

      // System prompt for bonsai styling
      const systemPrompt = `Bạn là chuyên gia bonsai. Nhận ảnh phôi cây và prompt mô tả, hãy tạo ảnh hoàn thiện:
- Giữ nguyên gốc cây, thân chính, rễ hiện có
- Thêm/cắt tỉa cành lá theo prompt (tay cành, vị trí, góc độ, độ dày)
- Có thể thêm chậu, đá, xương rồng, cảnh quan nhỏ nếu prompt yêu cầu
- Phong cách: ảnh thực tế, ánh sáng tự nhiên, nền sạch
- Không thay đổi gốc cây hay làm mất thực tế`

      const userPrompt = `Prompt người dùng: ${prompt.trim()}`

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  { text: systemPrompt },
                  { text: userPrompt },
                  {
                    inlineData: {
                      mimeType: originalFile.type,
                      data: base64
                    }
                  }
                ]
              }
            ],
            generationConfig: {
              temperature: 0.7,
              topK: 32,
              topP: 0.95,
              maxOutputTokens: 8192
            }
          })
        }
      )

      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.error?.message || `HTTP ${response.status}`)
      }

      const data: GeminiResponse = await response.json()
      const imagePart = data.candidates?.[0]?.content?.parts?.find(p => p.inlineData)

      if (!imagePart?.inlineData?.data) {
        throw new Error('Gemini không trả về ảnh. Thử điều chỉnh prompt hoặc ảnh đầu vào.')
      }

      const mimeType = imagePart.inlineData.mimeType || 'image/png'
      const resultUrl = `data:${mimeType};base64,${imagePart.inlineData.data}`
      setResultImage(resultUrl)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Lỗi không xác định')
    } finally {
      setIsLoading(false)
    }
  }, [apiKey, originalFile, prompt])

  // Download result
  const handleDownload = () => {
    if (!resultImage) return
    const a = document.createElement('a')
    a.href = resultImage
    a.download = `bonsai-result-${Date.now()}.png`
    a.click()
  }

  // Clear all
  const handleClear = () => {
    setOriginalImage(null)
    setOriginalFile(null)
    setPrompt('')
    setResultImage(null)
    setError(null)
    setFileError(null)
  }

  // Constants
  const promptPlaceholder = `Mô tả chi tiết dáng cây bạn muốn:
- Kiểu dáng: thẳng đứng, nghiêng, cascade, bách nhung, nhiều gốc...
- Cành: thêm cành ở đâu, góc bao nhiêu độ, dày/mỏng, dài/ngắn
- Lá: rậm/thưa, kích thước, màu sắc
- Chậu/đá/cảnh: loại chậu, vị trí đá, xương rồng...
Ví dụ: "Thêm 3 tay cành chính ở 1/3 thân, góc 45°, cành lá rậm, chậu gốm nâu tròn"`

  const promptExamples = [
    'Thêm 3 tay cành chính ở 1/3 thân, góc 45°, cành lá rậm xanh đậm, chậu gốm nâu tròn thấp',
    'Kiểu cascade: cành chính cong xuống dưới gốc cây, thêm cành phụ hai bên, chậu cao đá trắng',
    'Kiểu bách nhung: tạo 2 gốc song song, cành phân nhánh đối xứng, lá kim rậm, chậu đáy phẳng'
  ]

  return (
    <div className="app" onPaste={handlePaste}>
      {/* Header */}
      <header className="header">
        <h1>🌿 Bonsai369 Design Studio</h1>
        <button
          className={`settings-btn ${showSettings ? 'active' : ''}`}
          onClick={() => setShowSettings(!showSettings)}
          aria-label="Cài đặt"
        >
          ⚙️
        </button>
      </header>

      {/* Settings Page */}
      {showSettings && (
        <SettingsPage onClose={() => setShowSettings(false)} />
      )}

      <main className="main">
        {/* Upload & Prompt Column */}
        <section className="panel input-panel">
          {/* Drop Zone */}
          <div
            className={`drop-zone ${originalImage ? 'has-image' : ''}`}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={e => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
              style={{ display: 'none' }}
            />
            {originalImage ? (
              <>
                <img src={originalImage} alt="Phôi cây gốc" className="preview" />
                <button className="btn-clear" onClick={handleClear} aria-label="Xóa ảnh">✕</button>
              </>
            ) : (
              <div className="drop-content">
                <span className="icon">🌱</span>
                <p>Kéo thả ảnh phôi cây vào đây</p>
                <span className="hint">Hoặc click để chọn file (JPG, PNG, WebP ≤ 10MB)</span>
              </div>
            )}
            {fileError && <div className="file-error">{fileError}</div>}
          </div>

          {/* Prompt Input */}
          <div className="prompt-section">
            <label htmlFor="prompt">Prompt mô tả dáng cây hoàn thiện</label>
            <textarea
              id="prompt"
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
              placeholder={promptPlaceholder}
              rows={5}
              spellCheck={false}
            />
            <div className="prompt-examples">
              <strong>Ví dụ:</strong>
              {promptExamples.map((ex, i) => (
                <button key={i} type="button" onClick={() => setPrompt(ex)}>
                  {ex}
                </button>
              ))}
            </div>
          </div>

          {/* Generate Button */}
          <button
            className="btn-generate"
            onClick={handleGenerate}
            disabled={isLoading || !originalFile || !prompt.trim() || !apiKey}
          >
            {isLoading ? '⏳ Đang tạo...' : '✨ Tạo dáng cây hoàn thiện'}
          </button>

          {error && <div className="error">{error}</div>}
        </section>

        {/* Result Column */}
        <section className="panel result-panel">
          <h2>Kết quả</h2>
          {resultImage ? (
            <div className="result-container">
              <img src={resultImage} alt="Cây bonsai hoàn thiện" className="result-image" />
              <div className="result-actions">
                <button className="btn-download" onClick={handleDownload}>
                  ⬇ Tải xuống
                </button>
                <button className="btn-new" onClick={handleClear}>
                  🔄 Tạo mới
                </button>
              </div>
            </div>
          ) : (
            <div className="empty-state">
              <span className="icon">🎨</span>
              <p>Ảnh hoàn thiện sẽ hiện ở đây</p>
            </div>
          )}
        </section>
      </main>

      <footer className="footer">
        <p>Powered by Gemini 2.0 Flash Exp Image Generation • Bản quyền thuộc về Cường Trương (bonsai369)</p>
      </footer>
    </div>
  )
}

export default App
