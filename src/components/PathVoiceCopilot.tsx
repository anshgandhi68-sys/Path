"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  MessageSquare,
  Mic,
  MicOff,
  Send,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { PathLogo } from "@/components/PathLogo";
import type { CopilotAction } from "@/app/api/v1/assistant/route";

interface ChatMessage {
  id: string;
  sender: "user" | "assistant";
  text: string;
  action?: CopilotAction;
}

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: {
      [index: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

const SUGGESTIONS = [
  "Route from Main Gate to Lecture Hall Complex",
  "Route to Campus Hospital for powered wheelchair",
  "Open report page to paste a photo",
  "Show real-life people stories",
  "What barriers exist right now?",
];

let msgSeq = 0;
function nextMsgId(prefix: string) {
  msgSeq += 1;
  return `${prefix}-${msgSeq}`;
}

export function PathVoiceCopilot() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceSpeakOut, setVoiceSpeakOut] = useState(true);
  const speechSupported = useSyncExternalStore(
    () => () => {},
    () => {
      const win = window as unknown as {
        SpeechRecognition?: unknown;
        webkitSpeechRecognition?: unknown;
      };
      return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
    },
    () => false
  );
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      sender: "assistant",
      text: "Hello — I am the PATH Voice & Navigation Copilot. Tap the microphone to speak or type any command to route, report barriers, or control the website.",
    },
  ]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  function speakText(text: string) {
    if (!voiceSpeakOut || typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "en-IN";
      utter.rate = 1.02;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore synthesis errors in restricted environments
    }
  }

  async function sendCommand(commandText: string) {
    const trimmed = commandText.trim();
    if (!trimmed || busy) return;

    const userMsg: ChatMessage = {
      id: nextMsgId("u"),
      sender: "user",
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setBusy(true);

    try {
      const res = await fetch("/api/v1/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed, currentPath: pathname }),
      });
      const data = (await res.json()) as {
        reply: string;
        action?: CopilotAction;
      };

      const botMsg: ChatMessage = {
        id: nextMsgId("a"),
        sender: "assistant",
        text: data.reply || "Done.",
        action: data.action,
      };
      setMessages((prev) => [...prev, botMsg]);
      speakText(botMsg.text);

      if (data.action?.type === "NAVIGATE") {
        router.push(data.action.url);
      } else if (data.action?.type === "DOM_SCROLL") {
        if (data.action.direction === "down") {
          window.scrollBy({ top: 520, behavior: "smooth" });
        } else if (data.action.direction === "up") {
          window.scrollBy({ top: -520, behavior: "smooth" });
        } else {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: nextMsgId("err"),
          sender: "assistant",
          text: "Could not reach the PATH assistant service right now.",
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  function toggleVoiceRecognition() {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;

    const rec = new SpeechRec();
    rec.lang = "en-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    recognitionRef.current = rec;

    rec.onresult = (event: SpeechRecognitionEventLike) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      setListening(false);
      if (transcript) {
        sendCommand(transcript);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);

    setListening(true);
    rec.start();
  }

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open PATH Voice and AI Assistant"
          className="group inline-flex items-center gap-3 rounded-full bg-[#0E1621] text-[#F6F5F1] pl-3 pr-5 py-3 shadow-xl border border-white/15 hover:bg-[#027E90] transition-colors"
        >
          <PathLogo size={24} variant="light" markOnly />
          <span className="text-[11px] font-medium uppercase tracking-[0.12em]">
            Voice & AI Copilot
          </span>
          <MessageSquare className="w-4 h-4 text-[#E9AE58]" aria-hidden="true" />
        </button>
      ) : (
        <section
          role="dialog"
          aria-label="PATH Voice and AI Website Controller"
          className="w-[calc(100vw-2.5rem)] sm:w-[400px] bg-[#F6F5F1] border border-[#0E1621] shadow-2xl flex flex-col max-h-[560px]"
        >
          {/* Header */}
          <div className="bg-[#0E1621] text-[#F6F5F1] px-4 py-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <PathLogo size={22} variant="light" markOnly />
              <div>
                <p className="text-xs font-medium tracking-[0.08em] uppercase">
                  PATH Voice Copilot
                </p>
                <p className="text-[10px] text-[#9AA5B1]">
                  Control navigation & pages by voice or text
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (voiceSpeakOut && "speechSynthesis" in window) {
                    window.speechSynthesis.cancel();
                  }
                  setVoiceSpeakOut((v) => !v);
                }}
                aria-label={voiceSpeakOut ? "Mute voice replies" : "Unmute voice replies"}
                className="p-1.5 text-[#D1D7DD] hover:text-white"
              >
                {voiceSpeakOut ? (
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <VolumeX className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close PATH Copilot"
                className="p-1.5 text-[#D1D7DD] hover:text-white"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Conversation History */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F6F5F1]">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${
                  m.sender === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[85%] px-3.5 py-2.5 text-xs leading-relaxed ${
                    m.sender === "user"
                      ? "bg-[#0E1621] text-[#F6F5F1]"
                      : "bg-white border border-[#DDDAD1] text-[#0E1621]"
                  }`}
                >
                  {m.text}
                </div>
                {m.action && m.action.type === "NAVIGATE" && (() => {
                  const navUrl = m.action.url;
                  const navLabel = m.action.label;
                  return (
                    <button
                      type="button"
                      onClick={() => router.push(navUrl)}
                      className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-[0.08em] text-[#027E90] hover:underline"
                    >
                      <span>{navLabel}</span>
                      <ArrowRight className="w-3 h-3" aria-hidden="true" />
                    </button>
                  );
                })()}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Voice/Click Prompts */}
          <div className="px-3 py-2 border-t border-[#DDDAD1] bg-[#ECEAE3] flex gap-1.5 overflow-x-auto">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => sendCommand(s)}
                className="shrink-0 text-[10px] px-2.5 py-1 bg-white border border-[#DDDAD1] hover:border-[#027E90] text-[#0E1621]"
              >
                {s}
              </button>
            ))}
          </div>

          {/* Input + Speak Microphone */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendCommand(input);
            }}
            className="p-3 bg-white border-t border-[#DDDAD1] flex items-center gap-2"
          >
            <button
              type="button"
              onClick={toggleVoiceRecognition}
              disabled={!speechSupported}
              title={
                speechSupported
                  ? "Speak voice command"
                  : "Speech recognition requires Chrome/Edge/Safari"
              }
              aria-label={listening ? "Stop listening" : "Speak command"}
              className={`p-2.5 rounded-full border transition-colors shrink-0 ${
                listening
                  ? "bg-[#B91C1C] text-white border-[#B91C1C] animate-pulse"
                  : speechSupported
                  ? "bg-[#F6F5F1] text-[#0E1621] border-[#DDDAD1] hover:border-[#027E90]"
                  : "bg-[#ECEAE3] text-[#9AA5B1] border-[#DDDAD1] cursor-not-allowed"
              }`}
            >
              {listening ? (
                <MicOff className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Mic className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                listening
                  ? "Listening... speak your command"
                  : "Speak or type (e.g. Route to Hospital)..."
              }
              aria-label="Command for PATH Voice Copilot"
              className="flex-1 border border-[#DDDAD1] bg-[#F6F5F1] px-3 py-2 text-xs text-[#0E1621]"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Send command"
              className="p-2.5 rounded-full bg-[#027E90] text-white hover:bg-[#0E1621] transition-colors disabled:opacity-40 shrink-0"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
