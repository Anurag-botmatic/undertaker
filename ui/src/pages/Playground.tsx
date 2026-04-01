import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/api/client";
import { useWebSocket } from "@/hooks/use-websocket";
import { Send, Bot, User, Loader2 } from "lucide-react";
import ReactMarkdown from "react-markdown";

interface Message {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  runId?: string;
  status?: string;
}

export default function Playground() {
  const [selectedAgentId, setSelectedAgentId] = useState("");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { data: agents } = useQuery({ queryKey: ["agents"], queryFn: () => api.agents.list() });

  useWebSocket((event) => {
    if (event.type === "run:completed") {
      const payload = event.payload as { runId: string; output: string };
      setMessages((prev) =>
        prev.map((m) =>
          m.runId === payload.runId
            ? { ...m, content: payload.output, status: "completed" }
            : m
        )
      );
      setIsRunning(false);
    } else if (event.type === "run:failed") {
      const payload = event.payload as { runId: string; error: string };
      setMessages((prev) =>
        prev.map((m) =>
          m.runId === payload.runId
            ? { ...m, content: `Error: ${payload.error}`, status: "failed" }
            : m
        )
      );
      setIsRunning(false);
    }
  });

  const runMutation = useMutation({
    mutationFn: (data: { agentId: string; input: string }) => api.runs.create(data),
    onSuccess: (run: any) => {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "",
          timestamp: new Date().toISOString(),
          runId: run.id,
          status: "running",
        },
      ]);
    },
  });

  const handleSend = () => {
    if (!input.trim() || !selectedAgentId || isRunning) return;

    const userMessage: Message = {
      role: "user",
      content: input.trim(),
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsRunning(true);
    setInput("");

    runMutation.mutate({ agentId: selectedAgentId, input: input.trim() });
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div className="flex h-[calc(100vh-6rem)] flex-col space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Playground</h1>
          <p className="text-muted-foreground">Test your agents interactively</p>
        </div>

        <select
          value={selectedAgentId}
          onChange={(e) => {
            setSelectedAgentId(e.target.value);
            setMessages([]);
          }}
          className="rounded-md border border-border bg-card px-3 py-2 text-sm"
        >
          <option value="">Select an agent...</option>
          {agents?.map((agent: any) => (
            <option key={agent.id} value={agent.id}>
              {agent.name} ({agent.model})
            </option>
          ))}
        </select>
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto rounded-lg border border-border bg-card p-4 space-y-4">
        {messages.length === 0 && (
          <div className="flex h-full items-center justify-center">
            <div className="text-center">
              <Bot className="mx-auto h-12 w-12 text-muted-foreground" />
              <p className="mt-3 text-muted-foreground">
                {selectedAgentId ? "Send a message to start testing" : "Select an agent to begin"}
              </p>
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <div key={i} className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            {msg.role === "assistant" && (
              <div className="rounded-md bg-primary/15 p-2 h-fit">
                <Bot className="h-4 w-4 text-primary" />
              </div>
            )}
            <div
              className={`max-w-[70%] rounded-lg px-4 py-3 text-sm ${
                msg.role === "user"
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary"
              }`}
            >
              {msg.status === "running" ? (
                <div className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="text-muted-foreground">Thinking...</span>
                </div>
              ) : (
                <div className="prose prose-sm prose-invert max-w-none">
                  <ReactMarkdown>{msg.content}</ReactMarkdown>
                </div>
              )}
            </div>
            {msg.role === "user" && (
              <div className="rounded-md bg-secondary p-2 h-fit">
                <User className="h-4 w-4" />
              </div>
            )}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input area */}
      <div className="flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
          placeholder={selectedAgentId ? "Type your message..." : "Select an agent first"}
          disabled={!selectedAgentId || isRunning}
          className="flex-1 rounded-md border border-border bg-card px-4 py-3 text-sm placeholder:text-muted-foreground disabled:opacity-50"
        />
        <button
          onClick={handleSend}
          disabled={!input.trim() || !selectedAgentId || isRunning}
          className="rounded-md bg-primary px-4 py-3 text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
