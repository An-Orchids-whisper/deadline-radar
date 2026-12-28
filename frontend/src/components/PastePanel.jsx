import { useRef, useState } from 'react'
import { FileUp, Loader2, Plus, X } from 'lucide-react'

const SAMPLE =
  'Dear student, the semester fee must be paid by 12 January 2027 at 5 pm. ' +
  'Hostel registration closes on 20 January 2027. The internship interview is on 5 February 2027 at 11 am.'

export default function PastePanel({ open, onClose, onExtract, onPdf, busy, error }) {
  const [text, setText] = useState('')
  const fileRef = useRef(null)

  if (!open) return null

  return (
    <section className="border-b hairline surface">
      <div className="flex items-start gap-3 px-4 py-3">
        <div className="flex-1">
          <label className="mb-1.5 block text-[13px] font-medium">Paste a mail, circular or notice</label>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            placeholder="Dates are picked up from the text. English or Hindi, any format."
            className="field resize-y font-mono text-[12.5px] leading-relaxed"
          />
          <div className="mt-2 flex items-center gap-2">
            <button className="btn-primary" disabled={busy || text.trim().length < 4} onClick={() => onExtract(text)}>
              {busy ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
              {busy ? 'Reading' : 'Find deadlines'}
            </button>
            <button className="btn" onClick={() => setText(SAMPLE)} type="button">
              Use a sample
            </button>
            {onPdf ? (
              <button className="btn" onClick={() => fileRef.current?.click()} type="button">
                <FileUp size={13} strokeWidth={1.8} /> PDF
              </button>
            ) : null}
            <input
              ref={fileRef}
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) onPdf(file)
                e.target.value = ''
              }}
            />
            {error ? <span className="text-xs text-red-500">{error}</span> : null}
            <button className="btn ml-auto" onClick={onClose} type="button">
              <X size={13} /> Close
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
