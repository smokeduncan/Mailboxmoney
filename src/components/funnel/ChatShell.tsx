import { ChatWindow } from "./ChatWindow";

type ChatShellProps = {
  repSlug: string;
  repDisplayName: string;
};

export function ChatShell({ repSlug, repDisplayName }: ChatShellProps) {
  return <ChatWindow repSlug={repSlug} repDisplayName={repDisplayName} />;
}
