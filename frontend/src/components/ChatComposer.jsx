import { useState } from 'react'

const SUGGESTED_QUESTIONS = [
  'Which vendor has the lowest price?',
  'Which vendor has the strongest SLA?',
  'What information is missing?',
  'What are the biggest risks?',
]

export function ChatComposer({ onSubmit, disabled }) {
  const [question, setQuestion] = useState('')

  function submit(value) {
    const trimmed = value.trim()
    if (!trimmed || disabled) return
    onSubmit(trimmed)
    setQuestion('')
  }

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit(question)
        }}
        className="flex items-end gap-4 border-b border-line pb-4"
      >
        <label htmlFor="ask-input" className="sr-only">
          Ask a question about the uploaded proposals
        </label>
        <input
          id="ask-input"
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about the uploaded proposals…"
          className="w-full bg-transparent py-3 text-lg text-paper placeholder:text-mist focus:outline-none"
        />
        <button
          type="submit"
          disabled={disabled || question.trim().length === 0}
          className="shrink-0 border border-accent px-5 py-2.5 font-mono text-xs tracking-widest text-accent transition-colors hover:bg-accent hover:text-accent-ink disabled:cursor-not-allowed disabled:border-line disabled:text-mist disabled:hover:bg-transparent"
        >
          ASK
        </button>
      </form>

      <div className="mt-4 flex flex-wrap gap-2">
        {SUGGESTED_QUESTIONS.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            onClick={() => submit(suggestion)}
            disabled={disabled}
            className="border border-line px-3 py-1.5 text-left text-xs text-mist transition-colors hover:border-accent hover:text-paper disabled:cursor-not-allowed disabled:opacity-50"
          >
            {suggestion}
          </button>
        ))}
      </div>
    </div>
  )
}
