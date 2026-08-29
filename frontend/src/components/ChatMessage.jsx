export function ChatMessage({ message }) {
  if (message.role === 'user') {
    return (
      <div className="border-t border-line py-6">
        <p className="font-mono text-xs tracking-widest text-mist">QUESTION</p>
        <p className="mt-2 text-lg text-paper">{message.content}</p>
      </div>
    )
  }

  if (message.role === 'unavailable') {
    return (
      <div className="border-t border-line py-6">
        <p className="font-mono text-xs tracking-widest text-danger">
          AI PROCUREMENT ASSISTANT CURRENTLY UNAVAILABLE
        </p>
        <p className="mt-2 text-sm text-mist">{message.content}</p>
      </div>
    )
  }

  return (
    <div className="border-t border-line py-6">
      <p className="font-mono text-xs tracking-widest text-accent">ANSWER</p>
      <p className="mt-2 text-lg text-paper">{message.content}</p>

      {message.citations?.map((citation, index) => (
        <div key={index} className="mt-5 border-l-2 border-line pl-4">
          <p className="font-mono text-[11px] tracking-widest text-mist">EVIDENCE</p>
          <p className="mt-1 text-sm text-paper">"{citation.snippet}"</p>
          <p className="mt-2 font-mono text-[11px] tracking-widest text-mist">VENDOR</p>
          <p className="mt-1 text-sm text-mist">{citation.vendor_name}</p>
        </div>
      ))}
    </div>
  )
}
