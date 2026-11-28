"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, CircleHelp, Send, Sparkles } from "lucide-react";
import { MAX_QUESTION_LENGTH, MIN_QUESTION_LENGTH } from "@/lib/constants";
import type { ChatMessage } from "../hooks/use-advice-chat";
import { PageTitle } from "./cards";

const SUGGESTED_QUESTIONS = [
  "Is it okay for my child to play outside?",
  "How can I make my commute cleaner?",
  "What should I do about indoor smoke?",
] as const;

function AssistantAvatar({ size, large }: { size: number; large?: boolean }) {
  return (
    <div
      className={"assistant-avatar" + (large ? " large" : "")}
      aria-hidden="true"
    >
      <Sparkles size={size} />
    </div>
  );
}

function ChatWelcome({
  disabled,
  onAsk,
}: {
  disabled: boolean;
  onAsk: (question: string) => void;
}) {
  return (
    <div className="chat-welcome">
      <AssistantAvatar size={27} large />
      <h2>Hi, how can I help today?</h2>
      <p>
        Ask about a school run, your commute, exercise, or improving the air at
        home.
      </p>
      <div className="prompt-list">
        {SUGGESTED_QUESTIONS.map((prompt) => (
          <button
            type="button"
            key={prompt}
            disabled={disabled}
            onClick={() => onAsk(prompt)}
          >
            {prompt}
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  );
}

/** Conversational Gemini assistant grounded in the visitor's context. */
export function AskView({
  city,
  messages,
  sending,
  canAsk,
  onAsk,
}: {
  city: string;
  messages: ChatMessage[];
  sending: boolean;
  canAsk: boolean;
  onAsk: (question: string) => void;
}) {
  const [question, setQuestion] = useState("");
  const tooShort = question.trim().length < MIN_QUESTION_LENGTH;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (tooShort || sending || !canAsk) return;
    onAsk(question);
    setQuestion("");
  }

  return (
    <>
      <PageTitle
        eyebrow="AIRWISE AI"
        title="Ask what matters to you"
        description="Personal guidance grounded in your location, household and current outlook."
      />
      <div className="chat-card">
        <div className="chat-top">
          <AssistantAvatar size={20} />
          <div>
            <strong>Airwise assistant</strong>
            <span>Context-aware advice for {city}</span>
          </div>
          <span className="ai-badge">GEMINI AI</span>
        </div>
        <div
          className="chat-thread"
          role="log"
          aria-live="polite"
          aria-label="Conversation with Airwise"
          aria-busy={sending}
        >
          {messages.length === 0 && (
            <ChatWelcome disabled={!canAsk || sending} onAsk={onAsk} />
          )}
          {messages.map((message) => (
            <div key={message.id} className={"message " + message.role}>
              {message.role === "assistant" && <AssistantAvatar size={16} />}
              <p>
                <span className="sr-only">
                  {message.role === "assistant" ? "Airwise: " : "You: "}
                </span>
                {message.content}
              </p>
            </div>
          ))}
          {sending && (
            <div className="message assistant">
              <AssistantAvatar size={16} />
              <p>Thinking through your situation…</p>
            </div>
          )}
        </div>
        <form className="chat-input" onSubmit={submit}>
          <label className="sr-only" htmlFor="airwise-question">
            Ask Airwise a question
          </label>
          <input
            id="airwise-question"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="Ask about your day and the air…"
            maxLength={MAX_QUESTION_LENGTH}
            autoComplete="off"
          />
          <button
            type="submit"
            aria-label="Send question"
            disabled={!canAsk || sending || tooShort}
          >
            <Send size={18} aria-hidden="true" />
          </button>
        </form>
      </div>
      <p className="chat-disclaimer">
        <CircleHelp size={15} aria-hidden="true" /> AI guidance is general
        information, not medical advice. Seek a clinician for symptoms or urgent
        concerns.
      </p>
    </>
  );
}
