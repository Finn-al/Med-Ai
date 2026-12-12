interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

export interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

export function createIndonesianDictation(handlers: {
  onTranscript: (text: string) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}): SpeechRecognitionInstance | null {
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;
  if (!Recognition) {
    handlers.onError("Dikte suara tidak didukung di browser ini. Silakan ketik langsung.");
    return null;
  }

  const recognition = new Recognition();
  recognition.lang = "id-ID";
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript?.trim();
    if (transcript) {
      handlers.onTranscript(transcript);
    }
  };

  recognition.onerror = (event) => {
    const code = event?.error || "";
    if (code === "not-allowed" || code === "service-not-allowed") {
      handlers.onError("Izin mikrofon ditolak. Aktifkan akses mikrofon pada browser.");
    } else if (code !== "aborted") {
      handlers.onError("Suara tidak terdeteksi jelas. Silakan coba lagi.");
    }
  };

  recognition.onend = () => {
    handlers.onEnd();
  };

  return {
    lang: recognition.lang,
    interimResults: recognition.interimResults,
    maxAlternatives: recognition.maxAlternatives,
    start: () => {
      try {
        recognition.start();
      } catch {
        handlers.onError("Gagal memulai mikrofon. Periksa izin mikrofon browser Anda.");
        handlers.onEnd();
      }
    },
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // Ignore stop errors if already stopped
      }
    },
    onresult: recognition.onresult,
    onerror: recognition.onerror,
    onend: recognition.onend,
  };
}
