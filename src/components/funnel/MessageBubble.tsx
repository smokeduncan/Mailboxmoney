type MessageBubbleProps = {
  role: "assistant" | "user";
  content: string;
};

export function MessageBubble({ role, content }: MessageBubbleProps) {
  const isAssistant = role === "assistant";

  return (
    <div className={`bub ${isAssistant ? "ai" : "me"}`}>
      {isAssistant ? <small>AI</small> : null}
      {content}
    </div>
  );
}
