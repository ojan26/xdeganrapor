import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __deferredPWAPrompt?: BeforeInstallPromptEvent | null;
  }
}

function detectIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function buildTopLevelInstallUrl(): string {
  if (typeof window === 'undefined') return '/?install=1';
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('install', '1');
    return url.toString();
  } catch {
    return '/?install=1';
  }
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => (typeof window !== 'undefined' ? window.__deferredPWAPrompt ?? null : null)
  );
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isSafariDesktop, setIsSafariDesktop] = useState(false);
  const [isInIframe, setIsInIframe] = useState(false);
  const [topLevelInstallUrl, setTopLevelInstallUrl] = useState('/?install=1');

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);
    setIsInIframe(detectIframe());
    setTopLevelInstallUrl(buildTopLevelInstallUrl());

    const ua = window.navigator.userAgent.toLowerCase();
    const isIOSDevice = /iphone|ipad|ipod/.test(ua);
    const isSafari = /safari/.test(ua) && !/chrome|crios|edg|opr|fxios/.test(ua);
    setIsIOS(isIOSDevice);
    setIsSafariDesktop(!isIOSDevice && isSafari);

    // Sync prompt captured by early inline script before React mounted
    if (window.__deferredPWAPrompt) {
      setDeferredPrompt(window.__deferredPWAPrompt);
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      const promptEvent = e as BeforeInstallPromptEvent;
      window.__deferredPWAPrompt = promptEvent;
      setDeferredPrompt(promptEvent);
    };

    const handlePromptReady = () => {
      if (window.__deferredPWAPrompt) {
        setDeferredPrompt(window.__deferredPWAPrompt);
      }
    };

    const handleAppInstalled = () => {
      window.__deferredPWAPrompt = null;
      setDeferredPrompt(null);
      setIsInstalled(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('xdegan-pwa-prompt-ready', handlePromptReady);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('xdegan-pwa-installed', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('xdegan-pwa-prompt-ready', handlePromptReady);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('xdegan-pwa-installed', handleAppInstalled);
    };
  }, []);

  const install = async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    const promptEvent = deferredPrompt ?? window.__deferredPWAPrompt ?? null;
    if (!promptEvent) return 'unavailable';
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      // BeforeInstallPromptEvent can only be used once
      window.__deferredPWAPrompt = null;
      setDeferredPrompt(null);
      if (outcome === 'accepted') {
        setIsInstalled(true);
      }
      return outcome;
    } catch {
      window.__deferredPWAPrompt = null;
      setDeferredPrompt(null);
      return 'unavailable';
    }
  };

  return {
    isInstallable: !!(deferredPrompt ?? (typeof window !== 'undefined' ? window.__deferredPWAPrompt : null)),
    isInstalled,
    isIOS,
    isSafariDesktop,
    isInIframe,
    topLevelInstallUrl,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
