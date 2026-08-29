export function TypingIndicator() {
  return (
    <div className="flex items-center gap-1.5 py-2" role="status" aria-label="VendorIQ is thinking">
      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-mist [animation-delay:-0.3s] motion-reduce:animate-none" />
      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-mist [animation-delay:-0.15s] motion-reduce:animate-none" />
      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-mist motion-reduce:animate-none" />
    </div>
  )
}
