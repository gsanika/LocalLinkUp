import { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import { api } from '@/lib/api';

interface Conversation {
  id: string;
  name: string;
  initials: string;
  preview: string;
  imageUrl?: string;
  active?: boolean;
}

interface Message {
  id: number;
  conversationId: string;
  text: string;
  sender: 'me' | 'them';
  time: string;
}

const CONVERSATIONS: Conversation[] = [
  {
    id: 'sanika',
    name: 'Sanika Galgunde',
    initials: 'S',
    preview: 'yes i am ready',
    imageUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80&h=80&fit=crop',
  },
  {
    id: 'priya',
    name: 'Priya Mehta',
    initials: 'P',
    preview: 'Hi',
    imageUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=80&h=80&fit=crop',
  },
  {
    id: 'ravi',
    name: 'Ravi Kumar',
    initials: 'R',
    preview: 'Hi',
    imageUrl: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=80&h=80&fit=crop',
  },
];

function Avatar({ conversation, size = 'normal' }: { conversation: Conversation; size?: 'small' | 'normal' }) {
  const sizeClass = size === 'small' ? 'h-9 w-9 text-xs' : 'h-10 w-10 text-sm';
  if (conversation.imageUrl) {
    return (
      <img
        src={conversation.imageUrl}
        alt={conversation.name}
        className={`${sizeClass} rounded-full object-cover object-top`}
      />
    );
  }
  return (
    <span className={`${sizeClass} flex shrink-0 items-center justify-center rounded-full bg-primary font-bold text-white`}>
      {conversation.initials}
    </span>
  );
}

export function ChatPage() {
  const [activeId, setActiveId] = useState('sanika');
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const activeConversation =
    CONVERSATIONS.find((conversation) => conversation.id === activeId) || CONVERSATIONS[0];
  const activeMessages = messages.filter((message) => message.conversationId === activeId);

  useEffect(() => {
    document.title = 'Messages | LocalLink AI';
  }, []);

  useEffect(() => {
    let active = true;
    api.getChatMessages(activeId).then((res) => {
      if (active) setMessages((previous) => [
        ...previous.filter((message) => message.conversationId !== activeId),
        ...res.messages,
      ]);
    });
    return () => {
      active = false;
    };
  }, [activeId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [activeId, messages]);

  const handleSend = async (event: React.FormEvent) => {
    event.preventDefault();
    const text = input.trim();
    if (!text) return;
    setInput('');
    try {
      const res = await api.sendChatMessage({ conversationId: activeId, text, sender: 'me' });
      setMessages((previous) => [...previous, res.message]);
    } catch {
      setInput(text);
    }
  };

  return (
    <div className="h-[calc(100vh-3.5rem)] bg-card lg:flex">
      <aside className="hidden h-full w-72 shrink-0 border-r border-border lg:block">
        <h1 className="h-16 border-b border-border px-5 pt-5 text-base font-bold text-foreground">
          Messages
        </h1>
        <div className="py-2">
          {CONVERSATIONS.map((conversation) => (
            <button
              key={conversation.id}
              type="button"
              onClick={() => setActiveId(conversation.id)}
              className={`flex w-full items-center gap-3 px-5 py-3 text-left transition-colors ${
                activeId === conversation.id ? 'bg-muted/60' : 'hover:bg-muted/40'
              }`}
            >
              <Avatar conversation={conversation} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground">{conversation.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {messages
                    .filter((message) => message.conversationId === conversation.id)
                    .at(-1)?.text || conversation.preview}
                </p>
              </div>
            </button>
          ))}
        </div>
      </aside>

      <section className="flex h-full min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center gap-3 border-b border-border px-4 lg:px-5">
          <Avatar conversation={activeConversation} size="normal" />
          <div>
            <p className="text-sm font-bold text-foreground">{activeConversation.name}</p>
            {activeId === 'sanika' ? (
              <p className="text-xs font-medium text-green-600">Active</p>
            ) : (
              <p className="text-xs text-muted-foreground">Offline</p>
            )}
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 lg:px-5">
          {activeMessages.length === 0 ? (
            <div className="flex h-full items-center justify-center">
              <p className="text-sm text-muted-foreground">Start a conversation</p>
            </div>
          ) : (
            <div className="space-y-4">
              {activeMessages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.sender === 'me' ? 'justify-end' : 'justify-start'}`}
                >
                  {message.sender === 'me' ? (
                    <div className="max-w-[78%]">
                      <div className="rounded-2xl rounded-br-md bg-primary px-4 py-3 text-sm leading-5 text-white">
                        {message.text}
                      </div>
                      <p className="mt-1 text-right text-[11px] text-muted-foreground">{message.time}</p>
                    </div>
                  ) : (
                    <div className="max-w-[78%]">
                      <div className="rounded-2xl rounded-bl-md border border-border bg-secondary px-4 py-3 text-sm leading-5 text-foreground">
                        {message.text}
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">{message.time}</p>
                    </div>
                  )}
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        <form
          onSubmit={handleSend}
          className="flex shrink-0 items-center gap-2 border-t border-border px-3 py-3 lg:px-4"
        >
          <input
            type="text"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Type a message..."
            className="h-11 flex-1 rounded-lg border border-input bg-white px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          />
          <button
            type="submit"
            disabled={!input.trim()}
            aria-label="Send message"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary text-white transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </section>
    </div>
  );
}
