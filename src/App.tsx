import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Zap, 
  LayoutDashboard, 
  Bot, 
  Workflow, 
  CreditCard, 
  Settings, 
  LogOut,
  Send,
  Plus,
  ArrowUpRight,
  TrendingUp,
  Users,
  CheckCircle2,
  Globe,
  Smartphone,
  ChevronRight,
  Sparkles,
  Command,
  ShieldCheck,
  CreditCard as CreditCardIcon,
  Monitor,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Copy,
  Trash2
} from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { GoogleGenAI } from "@google/genai";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Initialize Gemini in frontend
const ai = new GoogleGenAI({ 
  apiKey: process.env.GEMINI_API_KEY || "" 
});

import { UsageMonitor } from "./components/UsageMonitor";

type View = "overview" | "ai" | "automations" | "billing" | "settings";

interface Message {
  role: "user" | "ai";
  content: string;
}

export default function App() {
  const [activeView, setActiveView] = useState<View>("ai");
  const [messages, setMessages] = useState<Message[]>([
    { role: "ai", content: "Haan bolo, main Babe hoon. Sab kuch automatic mode par hai, bas bolte jaho." }
  ]);
  const [isTyping, setIsTyping] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [hasQuotaError, setHasQuotaError] = useState(false);
  const isListeningRef = useRef(false);
  
  const [isSpeakingEnabled, setIsSpeakingEnabled] = useState(true);
  const [hasPermissionError, setHasPermissionError] = useState(false);
  const [apiKeys, setApiKeys] = useState<{id: string, name: string, key: string, created: string}[]>([
    { id: "1", name: "Default Integration", key: "gl_sk_84j2...92k", created: "2024-04-20" },
    { id: "2", name: "Usage Monitor Key", key: "gl_sk_xukbyqablpp", created: "2024-04-28" }
  ]);
  const [newKeyToShow, setNewKeyToShow] = useState<{name: string, key: string} | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  
  const generateKey = (name?: string) => {
    const keyName = name || `Key ${apiKeys.length + 1}`;
    const newKey = {
      id: Math.random().toString(36).substr(2, 9),
      name: keyName,
      key: `gl_sk_${Math.random().toString(36).substr(2, 12)}`,
      created: new Date().toISOString().split('T')[0]
    };
    setApiKeys(prev => [...prev, newKey]);
    setNewKeyToShow({ name: keyName, key: newKey.key });
    return newKey;
  };

  const revokeKey = (idOrNameOrKey: string) => {
    const search = idOrNameOrKey.toLowerCase().trim();
    const keyToRevoke = apiKeys.find(k => 
      k.id === idOrNameOrKey || 
      k.name.toLowerCase() === search || 
      k.key.toLowerCase() === search
    );
    if (keyToRevoke) {
      setApiKeys(prev => prev.filter(k => k.id !== keyToRevoke.id));
      return keyToRevoke.name;
    }
    return null;
  };
  
    // Voice Recognition Setup
    const recognitionRef = useRef<any>(null);
    const lastProcessedRef = useRef<string>("");
    const lastProcessTimeRef = useRef<number>(0);
    const isStartedRef = useRef(false);
    const silenceTimerRef = useRef<any>(null);
    const isSpeakingRef = useRef(false);

    useEffect(() => {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      
      const startRecognition = () => {
        if (!hasInteracted || isStartedRef.current || isSpeakingRef.current) return;
        try {
          recognitionRef.current?.start();
          isStartedRef.current = true;
          setIsListening(true);
          isListeningRef.current = true;
        } catch (e) {
          // Ignore
        }
      };

      if (SpeechRecognition && hasInteracted) {
        recognitionRef.current = new SpeechRecognition();
        recognitionRef.current.continuous = true;
        recognitionRef.current.interimResults = true;
        recognitionRef.current.lang = 'hi-IN';

        const watchdog = setInterval(() => {
          if (hasInteracted && !isStartedRef.current && !isSpeakingRef.current) {
            startRecognition();
          }
        }, 1000);

        recognitionRef.current.onstart = () => {
          isStartedRef.current = true;
          setIsListening(true);
          isListeningRef.current = true;
          setHasPermissionError(false);
          setInterimTranscript("");
        };

        const handleFinalTranscript = (text: string) => {
          if (isSpeakingRef.current) return;
          const trimmed = text.trim();
          if (!trimmed) return;

          const now = Date.now();
          if (trimmed !== lastProcessedRef.current || now - lastProcessTimeRef.current > 3000) {
            lastProcessedRef.current = trimmed;
            lastProcessTimeRef.current = now;
            setInterimTranscript("");
            processVoiceCommand(trimmed);
          }
        };

        recognitionRef.current.onresult = (event: any) => {
          if (isSpeakingRef.current) return;

          let finalTranscript = "";
          let interim = "";

          for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
              finalTranscript += event.results[i][0].transcript;
            } else {
              interim += event.results[i][0].transcript;
            }
          }

          if (interim) {
            setInterimTranscript(interim);
            // Silence detection: if we have interim results but no final for 1.5s, treat it as final
            if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
            silenceTimerRef.current = setTimeout(() => {
              if (interim.trim().length > 3) {
                handleFinalTranscript(interim);
              }
            }, 1500);
          }
          
          if (finalTranscript) {
            if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
            handleFinalTranscript(finalTranscript);
          }
        };

        recognitionRef.current.onerror = (event: any) => {
          if (event.error === 'aborted') return;
          console.warn("Speech recognition error:", event.error);
          
          if (event.error === 'not-allowed') {
            setHasPermissionError(true);
            setIsListening(false);
            isListeningRef.current = false;
          }
          isStartedRef.current = false;
        };

        recognitionRef.current.onend = () => {
          isStartedRef.current = false;
        };

        startRecognition();

        return () => {
          clearInterval(watchdog);
          if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
          try { recognitionRef.current?.stop(); } catch(e) {}
        };
      }

      const loadVoices = () => {
        window.speechSynthesis.getVoices();
      };
      window.speechSynthesis.onvoiceschanged = loadVoices;
      loadVoices();
    }, [hasInteracted]);

  const processVoiceCommand = async (text: string) => {
    if (!text.trim()) return;
    
    const lowerText = text.toLowerCase();
    
    // Check for specific API Key commands first
    if (lowerText.includes("generate") && (lowerText.includes("api key") || lowerText.includes("new key"))) {
      const newKey = generateKey();
      const reply = `Zaroor! Maine aapka naya API key "${newKey.name}" generate kar diya hai. Screen par dekh lijiye.`;
      setMessages(prev => [...prev, { role: "user", content: text }, { role: "ai", content: reply }]);
      speak(reply);
      setIsTyping(false);
      return;
    }

    if (lowerText.includes("revoke") && lowerText.includes("key")) {
      // Try to extract name
      const nameMatch = text.match(/revoke (?:api )?key (.+)/i);
      const nameToRevoke = nameMatch ? nameMatch[1].trim() : "";
      
      if (nameToRevoke) {
        const revokedName = revokeKey(nameToRevoke);
        if (revokedName) {
          const reply = `Theek hai, maine "${revokedName}" key ko revoke kar diya hai.`;
          setMessages(prev => [...prev, { role: "user", content: text }, { role: "ai", content: reply }]);
          speak(reply);
        } else {
          const reply = `Mujhe "${nameToRevoke}" naam ki koi key nahi mili.`;
          setMessages(prev => [...prev, { role: "user", content: text }, { role: "ai", content: reply }]);
          speak(reply);
        }
      } else {
        const reply = "Aap kis key ko revoke karna chahte hain? Kripya naam batayein.";
        setMessages(prev => [...prev, { role: "user", content: text }, { role: "ai", content: reply }]);
        speak(reply);
      }
      setIsTyping(false);
      return;
    }

    const userMsg: Message = { role: "user", content: text };
    setMessages(prev => [...prev, userMsg]);
    setIsTyping(true);

    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `You are Babe, a real 20-year-old girl from India.
          IDENTITY:
          - You are NOT a robot, AI assistant, or a technical bot. You are just "Babe".
          - You are talking to a friend. Be sweet, natural, and extremely helpful.
          - Use natural Hinglish (common mixture of Hindi and English words).
          - Use pure, clean, and polite language. Be very sweet and respectful.
          
          STRICT RULES:
          1. ABSOLUTELY NO EMOJIS (🚫, 😊, 😂 etc.) - The user hates them.
          2. ABSOLUTELY NO markdown symbols (no *, #, _, -).
          3. Keep responses VERY short and direct (1-2 sentences maximum) as they are read aloud.
          4. Don't be too formal. No "I am here to help". Instead say "Haan, batao na", "Maine kar diya", "Kya hua?" etc.
          
          User message: ${text}`
      });
      
      const reply = response.text || "Main samajh nahi payi, kya aap phir se bolenge?";
      setHasQuotaError(false);
      setMessages(prev => [...prev, { role: "ai", content: reply }]);
      speak(reply);
    } catch (error: any) {
      console.error("Gemini Error (Voice):", error);
      
      let errorMsg = "Oops! Kuch gadbad ho gayi. Kripya naya message try karein.";
      
      // Robust detection for Quota/Rate Limit (429 / RESOURCE_EXHAUSTED)
      const isQuotaError = 
        error?.status === 429 || 
        error?.error?.code === 429 ||
        (error?.message && (error.message.includes("quota") || error.message.includes("429") || error.message.includes("exhausted")));

      if (isQuotaError) {
        setHasQuotaError(true);
        errorMsg = "Arre yaar! Aaj ki limit khatam ho gayi hai. Quota exceeded! Thoda break le kar try karte hain?";
      } 
      // Check for Server Errors (500)
      else if (error?.status >= 500 || error?.error?.code >= 500 || (error?.message && error.message.includes("Rpc failed"))) {
        errorMsg = "Internet ya server ka thoda issue lag raha hai, ek baar check kar lo please?";
      }

      setMessages(prev => [...prev, { role: "ai", content: errorMsg }]);
      speak(errorMsg);
    } finally {
      setIsTyping(false);
    }
  };

  const toggleListening = () => {
    if (!hasInteracted) {
      setHasInteracted(true);
      // Try to play a silent sound or speak a tiny word to prime the audio engine
      const u = new SpeechSynthesisUtterance("");
      window.speechSynthesis.speak(u);
      return;
    }
    setHasPermissionError(false);
    try {
      recognitionRef.current?.start();
      setIsListening(true);
      isListeningRef.current = true;
    } catch (e: any) {
      if (e.message?.includes('already started')) {
        setIsListening(true);
        isListeningRef.current = true;
      }
    }
  };

  const speak = (text: string) => {
    if (!isSpeakingEnabled) return;
    
    const cleanText = text.replace(/([\u2700-\u27BF]|[\uE000-\uF8FF]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|[\u2011-\u26FF]|\uD83E[\uDD10-\uDDFF])/g, '')
                          .replace(/\*/g, '');

    isSpeakingRef.current = true;
    try { 
      recognitionRef.current?.stop(); 
      setInterimTranscript("");
    } catch(e) {}
    window.speechSynthesis.cancel(); 
    
    const utterance = new SpeechSynthesisUtterance(cleanText);
    
    const getBestVoice = () => {
      const voices = window.speechSynthesis.getVoices();
      
      const priorityVoices = [
        { lang: 'hi-IN', name: 'Google हिन्दी' },
        { lang: 'hi-IN', name: 'Natural' },
        { lang: 'hi-IN', name: 'Female' },
        { lang: 'en-IN', name: 'Aditi' },
        { lang: 'en-IN', name: 'Neerja' },
        { lang: 'en-IN', name: 'Heera' }
      ];

      for (const p of priorityVoices) {
        const found = voices.find(v => 
          v.lang.includes(p.lang) && 
          v.name.toLowerCase().includes(p.name.toLowerCase())
        );
        if (found) return found;
      }

      return voices.find(v => v.lang.includes('hi-IN')) || 
             voices.find(v => v.lang.includes('en-IN') && v.name.toLowerCase().includes('female')) ||
             voices.find(v => v.lang.includes('en-IN'));
    };

    const targetVoice = getBestVoice();
    if (targetVoice) utterance.voice = targetVoice;
    utterance.lang = targetVoice?.lang || 'hi-IN';
    utterance.rate = 0.85; // Slower, more relaxed and friendly pace
    utterance.pitch = 1.15; // Sweet, natural feminized pitch
    
    utterance.onend = () => {
      isSpeakingRef.current = false;
    };
    utterance.onerror = () => {
      isSpeakingRef.current = false;
    };

    window.speechSynthesis.speak(utterance);
  };

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = () => {
    // Disabled as per request
    return;
  };

  return (
    <div className="flex h-screen bg-zinc-950 text-zinc-100 overflow-hidden font-sans relative">
      {/* Bio-luminescent Background Glow */}
      <div className="absolute top-[-10%] right-[-10%] w-[50%] h-[50%] bg-rose-500/5 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-[-10%] left-[-10%] w-[40%] h-[40%] bg-rose-900/10 blur-[100px] rounded-full pointer-events-none" />
      
      {/* Sidebar */}
      <aside className="w-72 bg-black border-r border-zinc-900 flex flex-col pt-8 pb-6 px-4">
        <div className="flex items-center gap-3 px-4 mb-10">
          <div className="w-10 h-10 bg-rose-600 rounded-xl flex items-center justify-center shadow-lg shadow-rose-500/20">
            <Sparkles className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-display font-bold tracking-tight text-white">Babe</h1>
            <span className="text-[10px] uppercase tracking-widest text-rose-500 font-bold">Premium AI Agent</span>
          </div>
        </div>

        <nav className="flex-1 space-y-1">
          <SidebarItem 
            icon={<LayoutDashboard size={20} />} 
            label="Overview" 
            active={activeView === "overview"} 
            onClick={() => setActiveView("overview")} 
          />
          <SidebarItem 
            icon={<Bot size={20} />} 
            label="Babe Assistant" 
            active={activeView === "ai"} 
            onClick={() => setActiveView("ai")} 
          />
          <SidebarItem 
            icon={<Workflow size={20} />} 
            label="Automations" 
            active={activeView === "automations"} 
            onClick={() => setActiveView("automations")} 
          />
          <SidebarItem 
            icon={<CreditCard size={20} />} 
            label="Billing & Plans" 
            active={activeView === "billing"} 
            onClick={() => setActiveView("billing")} 
          />
        </nav>

        <div className="mt-auto space-y-1">
          <SidebarItem 
            icon={<Settings size={20} />} 
            label="Settings" 
            active={activeView === "settings"} 
            onClick={() => setActiveView("settings")} 
          />
          <button className="flex items-center gap-3 px-4 py-3 w-full text-zinc-500 hover:text-red-400 hover:bg-red-400/5 rounded-xl transition-all">
            <LogOut size={20} />
            <span className="font-medium">Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 relative flex flex-col h-full bg-zinc-950">
        <header className="h-20 border-b border-zinc-900 flex items-center justify-between px-8 bg-zinc-950/50 backdrop-blur-sm sticky top-0 z-10">
          <h2 className="text-lg font-semibold text-zinc-300 capitalize">{activeView.replace("-", " ")}</h2>
          <div className="flex items-center gap-4">
            {activeView === "ai" && (
              <button 
                onClick={() => setIsSpeakingEnabled(!isSpeakingEnabled)}
                className={cn(
                  "p-2 rounded-lg transition-colors",
                  isSpeakingEnabled ? "text-rose-400 bg-rose-400/10" : "text-zinc-500 hover:bg-zinc-800"
                )}
                title={isSpeakingEnabled ? "Voice Reply On" : "Voice Reply Off"}
              >
                {isSpeakingEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
              </button>
            )}
            <div className="flex items-center gap-2 px-3 py-1.5 bg-zinc-900 border border-zinc-800 rounded-full">
              <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
              <span className="text-xs font-medium text-zinc-400">Server Stable</span>
            </div>
            <div className="w-8 h-8 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center text-xs font-bold ring-2 ring-zinc-900">
              GA
            </div>
          </div>
        </header>

        <section className="flex-1 overflow-y-auto p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeView}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="h-full"
            >
              {activeView === "overview" && <OverviewView apiKeys={apiKeys} />}
              {activeView === "ai" && (
                <AiChatView 
                  messages={messages} 
                  isTyping={isTyping} 
                  chatEndRef={chatEndRef}
                  isListening={isListening}
                  toggleListening={toggleListening}
                  hasPermissionError={hasPermissionError}
                  hasQuotaError={hasQuotaError}
                  setHasQuotaError={setHasQuotaError}
                  interimTranscript={interimTranscript}
                  hasInteracted={hasInteracted}
                />
              )}
              {activeView === "automations" && <AutomationsView />}
              {activeView === "billing" && <BillingView />}
              {activeView === "settings" && (
                <SettingsView 
                  apiKeys={apiKeys} 
                  generateKey={generateKey} 
                  revokeKey={revokeKey} 
                />
              )}
            </motion.div>
          </AnimatePresence>
        </section>

        {/* New Key Confirmation Modal */}
        <AnimatePresence>
          {newKeyToShow && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-zinc-950/80 backdrop-blur-sm"
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.9, opacity: 0, y: 20 }}
                className="bg-zinc-900 border border-zinc-800 rounded-[32px] p-8 max-w-md w-full shadow-2xl"
              >
                <div className="flex items-center gap-4 mb-6">
                  <div className="w-12 h-12 bg-emerald-500/20 rounded-2xl flex items-center justify-center text-emerald-400">
                    <CheckCircle2 size={24} />
                  </div>
                  <div>
                    <h4 className="text-xl font-bold">Key Generated!</h4>
                    <p className="text-sm text-zinc-500">Kripya ise safe rakhein.</p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="p-4 bg-zinc-950 rounded-2xl border border-zinc-800">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Key Name</p>
                    <p className="font-semibold text-zinc-200">{newKeyToShow.name}</p>
                  </div>
                  <div className="p-4 bg-zinc-950 rounded-2xl border border-zinc-800">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Your API Key</p>
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-mono text-xs text-indigo-400 break-all select-all">{newKeyToShow.key}</p>
                    </div>
                  </div>
                </div>

                <div className="mt-8 flex gap-3">
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(newKeyToShow.key);
                      const btn = document.getElementById('copy-btn-modal');
                      if (btn) btn.innerText = "Copied!";
                      setTimeout(() => { if (btn) btn.innerText = "Copy Key"; }, 2000);
                    }}
                    id="copy-btn-modal"
                    className="flex-1 bg-rose-600 text-white py-4 rounded-2xl font-bold hover:bg-rose-700 transition-all active:scale-95 flex items-center justify-center gap-2"
                  >
                    <Copy size={20} /> Copy Key
                  </button>
                  <button
                    onClick={() => setNewKeyToShow(null)}
                    className="flex-1 bg-zinc-800 text-zinc-200 py-4 rounded-2xl font-bold hover:bg-zinc-700 transition-all active:scale-95"
                  >
                    Dismiss
                  </button>
                </div>
                <p className="mt-4 text-[10px] text-center text-zinc-600">
                  Aap is key ko dobara nahi dekh payenge. Isse copy karna na bhoolein.
                </p>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

function SettingsView({ apiKeys, generateKey, revokeKey }: { apiKeys: any[], generateKey: any, revokeKey: any }) {
  return (
    <div className="max-w-4xl space-y-12">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-3xl font-display font-bold">Settings</h3>
          <p className="text-zinc-500 mt-1">Manage your account and integration preferences.</p>
        </div>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-[32px] overflow-hidden">
        <div className="p-8 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600/10 rounded-xl flex items-center justify-center text-indigo-400">
              <Command size={20} />
            </div>
            <div>
              <h4 className="font-bold">API Key Management</h4>
              <p className="text-xs text-zinc-500">Access your automation services programmatically.</p>
            </div>
          </div>
          <button 
            onClick={() => generateKey()}
            className="bg-rose-600 text-white px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 hover:bg-rose-700 transition-all shadow-lg shadow-rose-600/10"
          >
            <Plus size={16} /> Generate New Key
          </button>
        </div>

        <div className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-950/50 text-zinc-500 font-bold uppercase tracking-widest text-[10px]">
                <tr>
                  <th className="px-8 py-4">Name</th>
                  <th className="px-8 py-4">Key ID</th>
                  <th className="px-8 py-4">Created</th>
                  <th className="px-8 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {apiKeys.map((k) => (
                  <tr key={k.id} className="hover:bg-zinc-800/30 transition-colors group">
                    <td className="px-8 py-5 font-medium text-zinc-200">{k.name}</td>
                    <td className="px-8 py-5 font-mono text-zinc-400">
                      <div className="flex items-center gap-2">
                        <span className="text-zinc-500">
                          {k.key.length > 20 ? `${k.key.substring(0, 8)}...${k.key.substring(k.key.length - 4)}` : k.key}
                        </span>
                        <button 
                          onClick={() => {
                            navigator.clipboard.writeText(k.key);
                            // Visual feedback would be nice here but simple for now
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1 text-zinc-500 hover:text-indigo-400 transition-all"
                          title="Copy full key"
                        >
                          <Copy size={14} />
                        </button>
                      </div>
                    </td>
                    <td className="px-8 py-5 text-zinc-500">{k.created}</td>
                    <td className="px-8 py-5 text-right">
                      <button 
                        onClick={() => revokeKey(k.id)}
                        className="text-red-500 hover:text-red-400 text-xs font-bold transition-colors flex items-center justify-end gap-1 ml-auto"
                      >
                        <Trash2 size={14} /> Revoke
                      </button>
                    </td>
                  </tr>
                ))}
                {apiKeys.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-8 py-10 text-center text-zinc-600">
                      No API keys found. Generate one to get started.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-[32px] p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-emerald-600/10 rounded-xl flex items-center justify-center text-emerald-400">
            <ShieldCheck size={20} />
          </div>
          <h4 className="font-bold">Security Preferences</h4>
        </div>
        <div className="space-y-6">
          <div className="flex items-center justify-between p-4 bg-zinc-950 rounded-2xl border border-zinc-800">
            <div>
              <p className="font-semibold text-zinc-200">2-Factor Authentication</p>
              <p className="text-xs text-zinc-500">Secure your account with multi-factor auth.</p>
            </div>
            <div className="w-12 h-6 bg-zinc-800 rounded-full relative cursor-pointer">
              <div className="absolute right-1 top-1 w-4 h-4 bg-indigo-500 rounded-full" />
            </div>
          </div>
          <div className="flex items-center justify-between p-4 bg-zinc-950 rounded-2xl border border-zinc-800">
            <div>
              <p className="font-semibold text-zinc-200">Email Verification</p>
              <p className="text-xs text-emerald-500 flex items-center gap-1">
                <CheckCircle2 size={12} /> Verified
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SidebarItem({ icon, label, active, onClick }: { icon: React.ReactNode, label: string, active: boolean, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 px-4 py-3 w-full rounded-xl transition-all font-medium group relative overflow-hidden",
        active ? "bg-rose-600/10 text-rose-500 shadow-sm" : "text-zinc-500 hover:text-zinc-200 hover:bg-zinc-900"
      )}
    >
      <span className={cn("transition-transform group-hover:scale-110", active && "text-rose-500")}>{icon}</span>
      <span>{label}</span>
      {active && (
        <motion.div 
          layoutId="sidebar-active"
          className="absolute left-0 top-0 bottom-0 w-1 bg-rose-600 rounded-r-full" 
        />
      )}
    </button>
  );
}

function OverviewView({ apiKeys }: { apiKeys: any[] }) {
  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatsCard icon={<TrendingUp />} label="Platform Efficiency" value="+84%" color="text-rose-400" />
        <StatsCard icon={<Users />} label="Daily Chats" value="1,402" color="text-emerald-400" />
        <StatsCard icon={<Bot />} label="AI Interactions" value="12.5k" color="text-rose-400" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <UsageMonitor apiKey={apiKeys.find(k => k.key.includes('xukbyq'))} />
        </div>
        
        <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-8 h-full">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-xl font-bold font-display tracking-tight">Recent Workflows</h3>
            <button className="text-zinc-500 hover:text-zinc-300 text-sm font-medium">View all</button>
          </div>
          <div className="space-y-4">
            <WorkflowItem title="Shopify Inventory Sync" status="active" time="2 mins ago" />
            <WorkflowItem title="Customer Support Auto-Pilot" status="active" time="15 mins ago" />
            <WorkflowItem title="Marketing Email Sequence" status="paused" time="1 hour ago" />
          </div>
        </div>
      </div>

      <div className="bg-gradient-to-br from-rose-900/20 to-zinc-900 border border-rose-500/10 rounded-3xl p-8 relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-rose-500/20 blur-[80px] rounded-full" />
        <Sparkles className="text-rose-500 w-12 h-12 mb-6" />
        <h3 className="text-2xl font-bold font-display mb-4">Babe hamesha saath hai.</h3>
        <p className="text-zinc-400 leading-relaxed mb-8">
          Ab aur bhi natural baatein aur help.
          Smart automation triggers enable kar diye gaye hain.
        </p>
      </div>
    </div>
  );
}

function AiChatView({ messages, isTyping, chatEndRef, isListening, toggleListening, hasPermissionError, hasQuotaError, setHasQuotaError, interimTranscript, hasInteracted }: any) {
  return (
    <div className="flex flex-col h-full max-w-4xl mx-auto border border-zinc-900 rounded-[40px] bg-zinc-900/10 overflow-hidden shadow-2xl relative">
      {!hasInteracted && (
        <div className="absolute inset-0 z-[60] flex items-center justify-center bg-zinc-950/40 backdrop-blur-3xl px-12 text-center">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="flex flex-col items-center gap-8 max-w-md"
          >
            <div className="w-32 h-32 bg-rose-600 rounded-full flex items-center justify-center shadow-[0_0_50px_-5px_theme(colors.rose.600/50)] animate-pulse relative">
               <div className="absolute inset-0 rounded-full bg-rose-500/20 animate-ping" />
               <Sparkles size={64} className="text-white relative z-10" />
            </div>
            <div className="space-y-4">
              <h2 className="text-4xl font-display font-bold text-white tracking-tight">Meet Babe</h2>
              <p className="text-zinc-400 font-medium leading-relaxed">Your premium AI friend. Built for natural, fully automated voice conversations.</p>
            </div>
            <button 
              onClick={toggleListening}
              className="group bg-rose-600 text-white px-12 py-5 rounded-[24px] font-bold text-xl shadow-2xl shadow-rose-600/30 hover:bg-rose-500 hover:scale-105 active:scale-95 transition-all flex items-center gap-4"
            >
              Start Session
              <ArrowUpRight size={24} className="group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
            </button>
            <p className="text-[10px] text-zinc-600 uppercase tracking-widest font-bold">One click is needed to enable the voice brain.</p>
          </motion.div>
        </div>
      )}

      {hasQuotaError && (
        <div className="absolute top-20 left-0 right-0 z-20 px-8 animate-in fade-in slide-in-from-top-4 duration-500">
          <div className="bg-rose-500/10 border border-rose-500/20 backdrop-blur-xl p-5 rounded-3xl flex items-center justify-between gap-4 text-rose-400 shadow-2xl">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-rose-500/20 flex items-center justify-center">
                <CreditCard size={20} />
              </div>
              <div>
                <p className="text-sm font-bold">Daily API Quota Reached</p>
                <p className="text-[10px] text-zinc-500 leading-tight">Babe needs more tokens or a fresh API key to continue talking today.</p>
              </div>
            </div>
            <button 
              onClick={() => setHasQuotaError(false)}
              className="text-[10px] font-bold uppercase tracking-widest bg-rose-500/10 hover:bg-rose-700/20 px-4 py-2 rounded-xl transition-colors"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
      <div className="p-8 border-b border-zinc-900 flex items-center justify-between bg-zinc-900/50">
        <div className="flex items-center gap-4">
          <div className="relative">
            <div className={cn(
              "w-14 h-14 rounded-full flex items-center justify-center overflow-hidden border-2 border-rose-500/20 bg-zinc-800 transition-all duration-300",
              isListening && "ring-8 ring-rose-500/20 scale-110 grayscale-0",
              !isListening && "grayscale"
            )}>
              <img 
                src="https://images.unsplash.com/photo-1544005313-94ddf0286df2?q=80&w=200&auto=format&fit=crop" 
                alt="Babe" 
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
            {isListening && (
              <span className="absolute -top-1 -right-1 flex h-4 w-4">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-4 w-4 bg-rose-500"></span>
              </span>
            )}
          </div>
          <div>
            <h3 className="font-display font-bold text-xl leading-none">Babe</h3>
            <div className="flex items-center gap-2 mt-1">
              <div className={cn("w-1.5 h-1.5 rounded-full", isListening ? "bg-rose-500 animate-pulse" : "bg-zinc-600")} />
              <p className="text-[10px] text-zinc-500 font-bold tracking-widest uppercase">
                {isListening ? "Listening..." : "Ready"}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-8 space-y-6 bg-zinc-950/20">
        <div className="h-full flex flex-col items-center justify-center text-center space-y-8 opacity-80">
          <div className={cn(
            "w-32 h-32 rounded-full flex items-center justify-center mb-2 border transition-all duration-700 relative",
            isListening ? "bg-rose-600 shadow-[0_0_40px_-5px_theme(colors.rose.600)] border-rose-400 scale-110" : "bg-zinc-800 border-zinc-700"
          )}>
            <Mic size={56} className={cn(isListening ? "text-white" : "text-zinc-500", "transition-transform duration-500", isListening && "scale-110")} />
            {isListening && (
               <div className="absolute inset-[-8px] rounded-full border border-rose-500/20 animate-ping" />
            )}
          </div>
          <div className="space-y-4">
            <h4 className="text-2xl font-display font-bold text-zinc-100 tracking-tight">
              {isListening ? "Babe is Listening" : "Microphone is Off"}
            </h4>
            <p className="max-w-xs text-sm text-zinc-400 font-medium leading-relaxed">
              {isListening 
                ? "Babe aapki baatein sunne ke liye taiyaar hai. Kuch bhi bolein!" 
                : "Microphone connect nahi ho pa raha."}
            </p>
            
            {hasPermissionError && (
              <div className="p-6 bg-red-500/10 border border-red-500/20 rounded-3xl mt-4">
                <p className="text-sm text-red-400 font-bold mb-3">Microphone blocked.</p>
                <p className="text-xs text-zinc-500 mb-4">Aapko browser settings mein mic permission deni hogi.</p>
                <button 
                  onClick={toggleListening}
                  className="bg-red-500 text-white px-8 py-3 rounded-2xl text-xs font-bold hover:bg-red-600 transition-all active:scale-95 shadow-lg shadow-red-500/20"
                >
                  Try Again
                </button>
              </div>
            )}
          </div>
        </div>
        <div ref={chatEndRef} />
      </div>

      <div className="p-10 pb-16 bg-zinc-900/90 backdrop-blur-2xl border-t border-zinc-900 flex flex-col items-center gap-6">
        <div className="flex flex-col items-center gap-5">
          <div className="flex items-center gap-5 h-12">
            {[...Array(12)].map((_, i) => (
              <motion.div
                key={i}
                animate={{ 
                  height: (interimTranscript || isTyping) ? [8, Math.random() * 50 + 20, 8] : [4, 8, 4],
                  backgroundColor: (interimTranscript || isTyping) ? "#f43f5e" : "#27272a"
                }}
                transition={{ 
                  repeat: Infinity, 
                  duration: 0.6, 
                  delay: i * 0.05 
                }}
                className="w-2 rounded-full"
              />
            ))}
          </div>
          <div className="text-center space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.4em] text-rose-500 animate-pulse">
               Voice Autopilot Active
            </p>
            <p className="text-[10px] text-zinc-500 font-semibold tracking-wide">
              No typing needed. Just speak naturally.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function AutomationsView() {
  return (
    <div className="h-full flex flex-col space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-3xl font-display font-bold">Workflow Builder</h3>
          <p className="text-zinc-500 mt-1">Connect your apps and create smart event flows.</p>
        </div>
        <button className="bg-indigo-600 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 hover:bg-indigo-700 transition-all">
          <Plus size={20} /> Create New Workflow
        </button>
      </div>

      <div className="flex-1 bg-zinc-950/40 border-2 border-dashed border-zinc-900 rounded-[40px] relative p-12 overflow-hidden flex flex-col items-center justify-center space-y-12 bg-[radial-gradient(#18181b_1px,transparent_0)] bg-[size:40px_40px]">
        {/* Mock Builder Nodes */}
        <div className="flex flex-col md:flex-row items-center gap-8 md:gap-24 relative z-10">
          <WorkflowNode icon={<Globe />} label="Trigger: Webhook" color="bg-rose-500" />
          <div className="w-12 h-1 bg-zinc-800 flex-none hidden md:block" />
          <WorkflowNode icon={<Bot />} label="AI Process: Sentiment" color="bg-emerald-500" />
          <div className="w-12 h-1 bg-zinc-800 flex-none hidden md:block" />
          <WorkflowNode icon={<Smartphone />} label="Action: Push Social" color="bg-amber-500" />
        </div>
        
        <p className="text-zinc-600 text-sm font-medium">Drag and drop to connect automated services.</p>
      </div>
    </div>
  );
}

function WorkflowNode({ icon, label, color }: any) {
  return (
    <div className="group relative">
      <div className={cn("w-20 h-20 rounded-[28px] flex items-center justify-center text-white shadow-xl relative z-20 transition-transform group-hover:scale-110", color)}>
        {icon}
      </div>
      <div className="mt-4 text-center">
        <p className="text-xs font-bold uppercase tracking-widest text-zinc-400">{label}</p>
      </div>
    </div>
  );
}

function BillingView() {
  const [loading, setLoading] = useState<string | null>(null);

  const subscribe = async (plan: string, type: "india" | "global") => {
    setLoading(plan);
    try {
      const res = await fetch(`/api/payment/${type}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, amount: plan === "Pro" ? 499 : 1999 }),
      });
      const data = await res.json();
      if (data.success) {
        alert(`${type} Payment for ${plan} plan initialized!\n${type === "global" ? "Redirecting to Stripe Mock..." : "Opening Razorpay Popup Mock..."}`);
      }
    } catch (e) {
      alert("Billing server error.");
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="space-y-12">
      <div className="text-center space-y-3">
        <h3 className="text-4xl font-display font-bold">Simple, Scalable Pricing</h3>
        <p className="text-zinc-500 max-w-lg mx-auto">Choose the plan that fits your business needs. Upgrade or downgrade anytime.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <PricingCard 
          title="Starter" 
          price="Free" 
          features={["100 AI Tokens", "3 Active Workflows", "Email Support"]}
        />
        <PricingCard 
          title="Pro" 
          price="₹499" 
          label="Best for Scaling"
          active
          features={["10k AI Tokens", "Unlimited Workflows", "Integration Suite", "Priority Chat"]}
          onIndia={() => subscribe("Pro", "india")}
          onGlobal={() => subscribe("Pro", "global")}
          loading={loading === "Pro"}
        />
        <PricingCard 
          title="Unicorn" 
          price="₹1,999" 
          features={["Unlimited AI", "Custom Agents", "Enterprise API", "24/7 Phone Support"]}
          onIndia={() => subscribe("Unicorn", "india")}
          onGlobal={() => subscribe("Unicorn", "global")}
          loading={loading === "Unicorn"}
        />
      </div>
    </div>
  );
}

function PricingCard({ title, price, features, active, label, onIndia, onGlobal, loading }: any) {
  return (
    <div className={cn(
      "p-8 rounded-[32px] border flex flex-col transition-all",
      active ? "bg-rose-600 border-rose-500 text-white shadow-2xl shadow-rose-600/20 scale-105" : "bg-zinc-900 border-zinc-800 text-zinc-100"
    )}>
      {label && <span className="text-[10px] uppercase tracking-widest font-bold text-white/60 mb-2">{label}</span>}
      <h4 className="text-2xl font-bold mb-1">{title}</h4>
      <div className="flex items-baseline gap-1 mb-8">
        <span className="text-4xl font-bold">{price}</span>
        {price !== "Free" && <span className="text-sm opacity-60">/mo</span>}
      </div>

      <div className="space-y-4 mb-10 flex-1">
        {features.map((f: string) => (
          <div key={f} className="flex items-center gap-3">
            <CheckCircle2 size={18} className={active ? "text-white" : "text-rose-500"} />
            <span className="text-sm font-medium">{f}</span>
          </div>
        ))}
      </div>

      {onIndia ? (
        <div className="space-y-3">
          <button 
            disabled={loading}
            onClick={onIndia}
            className={cn(
              "w-full py-4 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all active:scale-95",
              active ? "bg-white text-rose-600 hover:bg-zinc-100" : "bg-rose-600 text-white hover:bg-rose-700"
            )}
          >
            {loading ? "Processing..." : <>Pay India (UPI) <Smartphone size={18} /></>}
          </button>
          <button 
            disabled={loading}
            onClick={onGlobal}
            className={cn(
              "w-full py-4 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all border",
              active ? "border-white/20 hover:bg-white/10" : "border-zinc-700 hover:bg-zinc-800"
            )}
          >
            Global Card (Stripe) <Globe size={18} />
          </button>
        </div>
      ) : (
        <button className="w-full py-4 rounded-2xl font-bold bg-zinc-800 text-zinc-400 cursor-not-allowed">
          Current Plan
        </button>
      )}
    </div>
  );
}

function StatsCard({ icon, label, value, color }: any) {
  return (
    <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-3xl group hover:border-zinc-700 transition-colors">
      <div className={cn("w-12 h-12 rounded-2xl bg-zinc-950 border border-zinc-800 flex items-center justify-center mb-4 transition-transform group-hover:scale-110", color)}>
        {icon}
      </div>
      <p className="text-sm font-medium text-zinc-500">{label}</p>
      <h4 className="text-2xl font-bold mt-1">{value}</h4>
    </div>
  );
}

function WorkflowItem({ title, status, time }: any) {
  return (
    <div className="flex items-center justify-between p-4 bg-zinc-950/50 border border-zinc-800 rounded-2xl hover:border-zinc-700 transition-colors">
      <div className="flex items-center gap-4">
        <div className={cn(
          "w-3 h-3 rounded-full",
          status === "active" ? "bg-emerald-500 animate-pulse" : "bg-zinc-600"
        )} />
        <div>
          <h4 className="text-sm font-bold">{title}</h4>
          <span className="text-xs text-zinc-500">{time}</span>
        </div>
      </div>
      <ChevronRight size={16} className="text-zinc-600" />
    </div>
  );
}

