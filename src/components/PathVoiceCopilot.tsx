"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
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

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

let msgSeq = 0;
function nextMsgId(prefix: string) {
  msgSeq += 1;
  return `${prefix}-${msgSeq}`;
}

export function dispatchCopilotAction(action: CopilotAction) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem("path:pending-action", JSON.stringify(action));
  } catch {
    // Ignore storage quota errors
  }
  window.dispatchEvent(
    new CustomEvent<CopilotAction>("path:copilot-action", { detail: action })
  );
}

const SUGGESTIONS = [
  "Who will see this website?",
  "Route from Koramangala to Indiranagar",
  "Route from CSMT to Gateway of India",
  "Take me from Main Gate to Lecture Hall Complex",
  "Download GeoJSON",
  "What barriers exist right now?",
];

function localClientFallback(trimmed: string): {
  reply: string;
  actions: CopilotAction[];
} {
  const lower = trimmed.toLowerCase();
  const clean = lower.replace(/[^a-z\s]/g, "").trim();
  if (/^h+e+l+o+/.test(clean) || /^h+i+$/.test(clean) || /^h+e+y+$/.test(clean)) {
    return {
      reply:
        "Hello! I am your private PATH Voice Copilot. I know all of Bengaluru and Mumbai — ask me to route anywhere, answer who uses PATH, or download your accessible route.",
      actions: [],
    };
  }
  if (lower.includes("who will see") || lower.includes("who uses")) {
    return {
      reply:
        "PATH serves wheelchair riders, seniors, caregivers, street auditors, BBMP/BMC city planners, and accessibility researchers across Bengaluru & Mumbai.",
      actions: [{ type: "NAVIGATE", url: "/stories", label: "View Who Uses PATH" }],
    };
  }
  if (lower.includes("scroll down")) {
    return { reply: "Scrolling down.", actions: [{ type: "DOM_SCROLL", direction: "down" }] };
  }
  if (lower.includes("scroll up")) {
    return { reply: "Scrolling up.", actions: [{ type: "DOM_SCROLL", direction: "up" }] };
  }
  if (lower.includes("majestic") || lower.includes("church") || lower.includes("bangalore")) {
    return {
      reply: "Opening Bengaluru route on PATH Navigate.",
      actions: [
        {
          type: "NAVIGATE",
          url: "/navigate?city=bengaluru&origin=blr-majestic&dest=blr-church-east",
          label: "Open Bengaluru Map",
        },
      ],
    };
  }
  if (lower.includes("navigate") || lower.includes("map")) {
    return {
      reply: "Opening PATH Navigate.",
      actions: [{ type: "NAVIGATE", url: "/navigate", label: "Open Map" }],
    };
  }
  if (lower.includes("report")) {
    return {
      reply: "Opening PATH Vision reporting.",
      actions: [{ type: "NAVIGATE", url: "/report", label: "Open Report" }],
    };
  }
  return {
    reply:
      'I heard "' +
      trimmed +
      '". Try saying "Route from Majestic to Church Street", "Take me from Main Gate to Lecture Hall Complex", or "Open Vision Studio".',
    actions: [],
  };
}

export function PathVoiceCopilot() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [callActive, setCallActive] = useState(false);
  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [micError, setMicError] = useState<string | null>(null);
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
  const callActiveRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const startCycleRef = useRef<() => void>(() => {});
  const sendCommandRef = useRef<(cmd: string) => Promise<void>>(async () => {});
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      sender: "assistant",
      text: 'Hello! I am your private PATH Voice Copilot. Start a Voice Call or tap Speak to control the entire website — say "Hello", "Route to Campus Hospital", "Open report page", or "Scroll down".',
    },
  ]);

  useEffect(() => {
    callActiveRef.current = callActive;
  }, [callActive]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open, interimText]);

  const stopRecognition = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      } catch {
        // Ignore abort errors
      }
      recognitionRef.current = null;
    }
    setListening(false);
    setInterimText("");
  }, []);

  const startRecognitionCycle = useCallback(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setMicError(
        "Voice recognition requires Chrome, Edge, or Safari. You can still type any command below."
      );
      return;
    }
    if (isSpeakingRef.current) return;

    stopRecognition();
    setMicError(null);

    const rec = new SpeechRec();
    rec.lang = "en-IN";
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    recognitionRef.current = rec;

    rec.onresult = (event: SpeechRecognitionEventLike) => {
      let interim = "";
      let finalTranscript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const t = res[0]?.transcript || "";
        if (res.isFinal) {
          finalTranscript += t;
        } else {
          interim += t;
        }
      }
      setInterimText(interim.trim());
      if (finalTranscript.trim()) {
        setInterimText("");
        setListening(false);
        void sendCommandRef.current(finalTranscript.trim());
      }
    };

    rec.onerror = (ev: SpeechRecognitionErrorEventLike) => {
      setListening(false);
      setInterimText("");
      if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
        setCallActive(false);
        callActiveRef.current = false;
        setMicError(
          "Microphone permission denied. Allow microphone access in browser settings or type below."
        );
      } else if (ev.error !== "no-speech" && ev.error !== "aborted") {
        setMicError(`Voice notice: ${ev.error}. Tap Speak to try again.`);
      }
    };

    rec.onend = () => {
      setListening(false);
      if (callActiveRef.current && !isSpeakingRef.current) {
        setTimeout(() => {
          if (callActiveRef.current && !isSpeakingRef.current) {
            startCycleRef.current();
          }
        }, 250);
      }
    };

    try {
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
    }
  }, [stopRecognition]);

  const speakText = useCallback(
    (text: string) => {
      if (
        !voiceSpeakOut ||
        typeof window === "undefined" ||
        !("speechSynthesis" in window)
      ) {
        if (callActiveRef.current) {
          setTimeout(() => {
            if (callActiveRef.current) startRecognitionCycle();
          }, 250);
        }
        return;
      }

      try {
        stopRecognition();
        window.speechSynthesis.cancel();
        isSpeakingRef.current = true;
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = "en-IN";
        utter.rate = 1.04;
        utter.onend = () => {
          isSpeakingRef.current = false;
          if (callActiveRef.current) {
            startRecognitionCycle();
          }
        };
        utter.onerror = () => {
          isSpeakingRef.current = false;
          if (callActiveRef.current) {
            startRecognitionCycle();
          }
        };
        window.speechSynthesis.speak(utter);
      } catch {
        isSpeakingRef.current = false;
      }
    },
    [voiceSpeakOut, startRecognitionCycle, stopRecognition]
  );

  const executeActions = useCallback(
    (actions: CopilotAction[]) => {
      for (const act of actions) {
        if (act.type === "END_CALL") {
          setCallActive(false);
          callActiveRef.current = false;
          stopRecognition();
          continue;
        }
        if (act.type === "NAVIGATE") {
          router.push(act.url);
          continue;
        }
        if (act.type === "DOM_SCROLL") {
          if (act.direction === "down") {
            window.scrollBy({ top: 520, behavior: "smooth" });
          } else if (act.direction === "up") {
            window.scrollBy({ top: -520, behavior: "smooth" });
          } else if (act.direction === "bottom") {
            window.scrollTo({
              top: document.body.scrollHeight,
              behavior: "smooth",
            });
          } else {
            window.scrollTo({ top: 0, behavior: "smooth" });
          }
          continue;
        }
        if (act.type === "CLICK_TEXT") {
          const needle = act.targetText.toLowerCase();
          const candidates = Array.from(
            document.querySelectorAll<HTMLElement>("button, a")
          );
          const match = candidates.find((el) =>
            (el.innerText || el.getAttribute("aria-label") || "")
              .toLowerCase()
              .includes(needle)
          );
          match?.click();
          continue;
        }
        dispatchCopilotAction(act);
      }
    },
    [router, stopRecognition]
  );

  const sendCommand = useCallback(
    async (commandText: string) => {
      const trimmed = commandText.trim();
      if (!trimmed) return;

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
          body: JSON.stringify({
            message: trimmed,
            currentPath: pathname,
            pageContext: {
              title: typeof document !== "undefined" ? document.title : "PATH",
            },
          }),
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as {
          reply: string;
          action?: CopilotAction;
          actions?: CopilotAction[];
        };

        const actionList =
          data.actions && data.actions.length > 0
            ? data.actions
            : data.action && data.action.type !== "NONE"
            ? [data.action]
            : [];

        const botMsg: ChatMessage = {
          id: nextMsgId("a"),
          sender: "assistant",
          text: data.reply || "Done.",
          action: actionList.find((a) => a.type === "NAVIGATE") ?? data.action,
        };
        setMessages((prev) => [...prev, botMsg]);

        executeActions(actionList);
        speakText(botMsg.text);
      } catch {
        const fb = localClientFallback(trimmed);
        const botMsg: ChatMessage = {
          id: nextMsgId("fb"),
          sender: "assistant",
          text: fb.reply,
          action: fb.actions.find((a) => a.type === "NAVIGATE"),
        };
        setMessages((prev) => [...prev, botMsg]);
        executeActions(fb.actions);
        speakText(fb.reply);
      } finally {
        setBusy(false);
      }
    },
    [pathname, executeActions, speakText]
  );

  useEffect(() => {
    startCycleRef.current = startRecognitionCycle;
    sendCommandRef.current = sendCommand;
  }, [startRecognitionCycle, sendCommand]);

  function handleStartOrEndCall() {
    if (callActive) {
      setCallActive(false);
      callActiveRef.current = false;
      stopRecognition();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      isSpeakingRef.current = false;
    } else {
      setOpen(true);
      setCallActive(true);
      callActiveRef.current = true;
      startRecognitionCycle();
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {!open ? (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleStartOrEndCall}
            aria-label="Start live voice call with PATH Copilot"
            className="inline-flex items-center gap-2 rounded-full bg-[#027E90] text-white px-4 py-3 shadow-xl border border-white/20 hover:bg-[#0E1621] transition-colors text-[11px] font-medium uppercase tracking-[0.12em]"
          >
            <Phone className="w-3.5 h-3.5 text-[#E9AE58]" aria-hidden="true" />
            <span>Voice Call</span>
          </button>
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open PATH Voice and AI Copilot"
            className="inline-flex items-center gap-2.5 rounded-full bg-[#0E1621] text-[#F6F5F1] pl-3 pr-5 py-3 shadow-xl border border-white/15 hover:bg-[#027E90] transition-colors"
          >
            <PathLogo size={22} variant="light" markOnly />
            <span className="text-[11px] font-medium uppercase tracking-[0.12em]">
              PATH Copilot
            </span>
          </button>
        </div>
      ) : (
        <section
          role="dialog"
          aria-label="PATH Voice and AI Website Controller"
          className="w-[calc(100vw-2rem)] sm:w-[420px] bg-[#F6F5F1] border border-[#0E1621] shadow-2xl flex flex-col max-h-[600px]"
        >
          {/* Header with Live Call indicator */}
          <div className="bg-[#0E1621] text-[#F6F5F1] px-4 py-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <PathLogo size={24} variant="light" markOnly />
              <div>
                <p className="text-xs font-medium tracking-[0.08em] uppercase flex items-center gap-2">
                  <span>PATH Voice Copilot</span>
                  {callActive && (
                    <span className="inline-flex items-center gap-1 text-[10px] text-[#E9AE58]">
                      <span className="w-2 h-2 rounded-full bg-[#E9AE58] animate-pulse" />
                      LIVE CALL
                    </span>
                  )}
                </p>
                <p className="text-[10px] text-[#9AA5B1]">
                  Private hands-free website controller
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleStartOrEndCall}
                disabled={!speechSupported}
                title={callActive ? "End Voice Call" : "Start Continuous Voice Call"}
                className={`px-2.5 py-1 rounded-full text-[10px] font-medium uppercase tracking-[0.08em] inline-flex items-center gap-1 ${
                  callActive
                    ? "bg-[#B91C1C] text-white"
                    : "bg-[#027E90] text-white hover:bg-[#0396AB]"
                } disabled:opacity-40`}
              >
                {callActive ? (
                  <>
                    <PhoneOff className="w-3 h-3" aria-hidden="true" />
                    <span>End Call</span>
                  </>
                ) : (
                  <>
                    <Phone className="w-3 h-3" aria-hidden="true" />
                    <span>Call</span>
                  </>
                )}
              </button>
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
                onClick={() => {
                  setOpen(false);
                }}
                aria-label="Minimize PATH Copilot"
                className="p-1.5 text-[#D1D7DD] hover:text-white"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Messages */}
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
                {m.action &&
                  m.action.type === "NAVIGATE" &&
                  (() => {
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

            {interimText && (
              <div className="flex justify-end">
                <div className="max-w-[85%] px-3 py-2 text-xs italic bg-[#027E90]/15 border border-[#027E90]/30 text-[#0E1621]">
                  Hearing: &ldquo;{interimText}&rdquo;
                </div>
              </div>
            )}

            {micError && (
              <p className="text-[11px] text-[#991B1B] bg-[#B91C1C]/10 border border-[#B91C1C]/30 p-2">
                {micError}
              </p>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Clickable Prompts */}
          <div className="px-3 py-2 border-t border-[#DDDAD1] bg-[#ECEAE3] flex gap-1.5 overflow-x-auto">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void sendCommand(s)}
                className="shrink-0 text-[10px] px-2.5 py-1 bg-white border border-[#DDDAD1] hover:border-[#027E90] text-[#0E1621]"
              >
                {s}
              </button>
            ))}
          </div>

          {/* Input + Single Speak Mic */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendCommand(input);
            }}
            className="p-3 bg-white border-t border-[#DDDAD1] flex items-center gap-2"
          >
            <button
              type="button"
              onClick={() => {
                if (listening) {
                  stopRecognition();
                } else {
                  startRecognitionCycle();
                }
              }}
              disabled={!speechSupported}
              aria-label={listening ? "Stop listening" : "Speak once"}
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
                  ? "Listening... speak naturally"
                  : "Say 'Hello', 'Route to Hospital', 'Scroll down'..."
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
