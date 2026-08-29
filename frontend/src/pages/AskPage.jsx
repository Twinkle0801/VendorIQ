import { useState } from 'react'
import { ChatComposer } from '../components/ChatComposer'
import { ChatMessage } from '../components/ChatMessage'
import { Reveal } from '../components/Reveal'
import { SectionHeading } from '../components/SectionHeading'
import { TypingIndicator } from '../components/TypingIndicator'
import { api } from '../services/api'

export function AskPage() {
  const [messages, setMessages] = useState([])
  const [asking, setAsking] = useState(false)

  async function handleSubmit(question) {
    setMessages((prev) => [...prev, { role: 'user', content: question }])
    setAsking(true)
    try {
      const response = await api.askQuestion(question)
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: response.answer, citations: response.citations },
      ])
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'unavailable', content: err.message }])
    } finally {
      setAsking(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-16 sm:py-24">
      <SectionHeading
        index="04"
        label="ASK AI"
        title={
          <>
            ASK THE
            <br />
            PROPOSALS.
          </>
        }
        description="Questions are answered strictly from the uploaded proposal text -- grounded, cited, and never invented."
      />

      <Reveal delay={0.1} className="mt-12">
        <ChatComposer onSubmit={handleSubmit} disabled={asking} />
      </Reveal>

      <div className="mt-2">
        {messages.map((message, index) => (
          <ChatMessage key={index} message={message} />
        ))}
        {asking && (
          <div className="border-t border-line py-6">
            <TypingIndicator />
          </div>
        )}
      </div>
    </div>
  )
}
