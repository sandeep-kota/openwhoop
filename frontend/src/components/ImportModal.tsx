import { useState, useCallback } from 'react'

interface Props {
  onImport: (file: File, type: 'xml' | 'hae-json' | 'sample') => void
  onClose: () => void
}

export function ImportModal({ onImport, onClose }: Props) {
  const [dragging, setDragging] = useState(false)
  const [selectedType, setSelectedType] = useState<'xml' | 'hae-json'>('xml')

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) onImport(file, selectedType)
  }, [onImport, selectedType])

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) onImport(file, selectedType)
  }

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-bg-card border border-border rounded-2xl p-6 w-full max-w-md shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-6">
          <h2 className="font-mono text-lg text-text-primary">Import Health Data</h2>
          <button onClick={onClose} className="text-text-muted hover:text-text-primary transition-colors text-xl">✕</button>
        </div>

        {/* Source type selector */}
        <div className="flex gap-2 mb-5">
          {([['xml', 'Apple XML Export'], ['hae-json', 'Health Auto Export']] as const).map(([val, label]) => (
            <button
              key={val}
              onClick={() => setSelectedType(val)}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-mono border transition-all ${
                selectedType === val
                  ? 'border-accent-green text-accent-green bg-accent-green/10'
                  : 'border-border text-text-muted hover:border-[#2e2e4e]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Drop zone */}
        <label
          className={`block border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
            dragging ? 'border-accent-green bg-accent-green/5' : 'border-border hover:border-[#2e2e4e]'
          }`}
          onDragOver={e => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
        >
          <input type="file" className="sr-only" accept=".xml,.zip,.json" onChange={handleFile} />
          <div className="text-3xl mb-3">📁</div>
          <p className="text-text-primary text-sm font-mono mb-1">Drop file here or click to browse</p>
          <p className="text-text-muted text-xs">
            {selectedType === 'xml' ? '.xml or .zip (Apple Health export)' : '.json (HAE Export Version 2)'}
          </p>
        </label>

        <div className="mt-4 border-t border-border pt-4">
          <button
            onClick={() => onImport(new File([], 'sample'), 'sample')}
            className="w-full py-2.5 rounded-lg border border-accent-blue/30 text-accent-blue text-sm font-mono hover:bg-accent-blue/10 transition-colors"
          >
            Load Sample Data (Demo)
          </button>
        </div>

        <div className="mt-4 text-xs text-text-muted leading-relaxed">
          <p className="font-mono mb-1">How to export from Apple Health:</p>
          <ol className="list-decimal list-inside space-y-0.5 text-[11px]">
            <li>Open Health app → Profile icon</li>
            <li>Tap "Export All Health Data"</li>
            <li>Share the export.zip here</li>
          </ol>
        </div>
      </div>
    </div>
  )
}
