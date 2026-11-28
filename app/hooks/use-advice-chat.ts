"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AirData } from "@/lib/air";
import { MIN_QUESTION_LENGTH } from "@/lib/constants";
import type { Profile } from "@/lib/profile";
import type { StationReading } from "@/lib/stations";

export type ChatMessage = {
  id: number;
  role: "user" | "assistant";
  content: string;
};

const FALLBACK_ERROR = "AI advice is unavailable right now.";

type AdviceContext = {
  profile: Profile;
  air: AirData | null;
  station: StationReading | null;
};

async function requestAdvice(
  question: string,
  { profile, air, station }: AdviceContext,
  signal: AbortSignal,
): Promise<string> {
  const response = await fetch("/api/advice", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      question,
      profile,
      air: air && { aqi: air.aqi, pm25: air.pm25, observedAt: air.observedAt },
      station,
    }),
    signal,
  });
  const data = (await response.json()) as { answer?: string; error?: string };
  if (!response.ok) throw new Error(data.error || FALLBACK_ERROR);
  return data.answer ?? "No answer was returned.";
}

/**
 * Chat state for the Gemini assistant. A conversation belongs to one
 * location: messages are tagged with the coordinates they were asked for and
 * an in-flight answer is cancelled when the location changes, so advice for
 * another city is never shown.
 */
export function useAdviceChat(context: AdviceContext) {
  const { latitude, longitude } = context.profile;
  const locationKey = `${latitude},${longitude}`;
  const [chat, setChat] = useState<{ key: string; messages: ChatMessage[] }>({
    key: locationKey,
    messages: [],
  });
  const [sendingKey, setSendingKey] = useState<string | null>(null);
  const nextId = useRef(0);
  const pending = useRef<AbortController | null>(null);
  const canAsk = Boolean(context.air || context.station);
  const sending = sendingKey === locationKey;

  useEffect(() => () => pending.current?.abort(), [locationKey]);

  const append = useCallback(
    (key: string, role: ChatMessage["role"], content: string) => {
      const message = { id: nextId.current++, role, content };
      setChat((current) => ({
        key,
        messages:
          current.key === key ? [...current.messages, message] : [message],
      }));
    },
    [],
  );

  const ask = useCallback(
    async (text: string) => {
      const question = text.trim();
      if (!canAsk || sending || question.length < MIN_QUESTION_LENGTH)
        return false;
      const controller = new AbortController();
      pending.current = controller;
      setSendingKey(locationKey);
      append(locationKey, "user", question);
      try {
        const answer = await requestAdvice(
          question,
          context,
          controller.signal,
        );
        if (!controller.signal.aborted)
          append(locationKey, "assistant", answer);
      } catch (cause) {
        if (!controller.signal.aborted)
          append(
            locationKey,
            "assistant",
            cause instanceof Error ? cause.message : FALLBACK_ERROR,
          );
      } finally {
        if (!controller.signal.aborted) setSendingKey(null);
      }
      return true;
    },
    [append, canAsk, context, locationKey, sending],
  );

  return {
    messages: chat.key === locationKey ? chat.messages : [],
    sending,
    canAsk,
    ask,
  };
}
