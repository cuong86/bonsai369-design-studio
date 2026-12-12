import { useState, useCallback, useRef } from 'react'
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

function App() {
  // State
  const [apiKey, setApiKey] = useState(() =>
    sessionStorage.getItem('gemini_api_key') || ''
  )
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

  // Persist API key
  const handleApiKeyChange = useCallback((key: string) => {
    setApiKey(key)
    if (key) sessionStorage.setItem('gemini_api_key', key)
    else sessionStorage.removeItem('gemini_api_key')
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

      {/* Settings Panel */}
      {showSettings && (
        <div className="settings-panel" role="dialog" aria-label="Cài đặt API">
          <div className="settings-content">
            <h2>Cài đặt Gemini API</h2>
            <p className="hint">
              Nhập API Key từ <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a>.
              Key được lưu trong sessionStorage (mất khi đóng tab).
            </p>
            <div className="input-group">
              <label htmlFor="apiKey">API Key</label>
              <input
                id="apiKey"
                type="password"
                value={apiKey}
                onChange={e => handleApiKeyChange(e.target.value)}
                placeholder="AIzaSy..."
                autoComplete="off"
              />
            </div>
            <button className="btn-close" onClick={() => setShowSettings(false)}>Đóng</button>
          </div>
        </div>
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
