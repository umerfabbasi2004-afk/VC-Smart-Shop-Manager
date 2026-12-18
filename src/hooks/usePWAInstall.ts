import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let sharedPrompt: BeforeInstallPromptEvent | null = null;
let sharedInstalled = false;
let initialized = false;
const listeners = new Set<() => void>();

function notifyListeners() {
  for (const listener of listeners) listener();
}

function ensureGlobalListeners() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  sharedInstalled =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;

  window.addEventListener('beforeinstallprompt', (event: Event) => {
    event.preventDefault();
    sharedPrompt = event as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    sharedInstalled = true;
    sharedPrompt = null;
    notifyListeners();
  });
}

export function usePWAInstall() {
  const [, setTick] = useState(0);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    ensureGlobalListeners();
    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const onUpdate = () => setTick((n) => n + 1);
    listeners.add(onUpdate);
    onUpdate();
    return () => {
      listeners.delete(onUpdate);
    };
  }, []);

  const install = async (): Promise<boolean> => {
    if (!sharedPrompt) return false;
    await sharedPrompt.prompt();
    const { outcome } = await sharedPrompt.userChoice;
    if (outcome === 'accepted') {
      sharedInstalled = true;
      sharedPrompt = null;
      notifyListeners();
      return true;
    }
    return false;
  };

  return {
    isInstallable: sharedPrompt !== null,
    isInstalled: sharedInstalled,
    isIOS,
    install,
  };
}
