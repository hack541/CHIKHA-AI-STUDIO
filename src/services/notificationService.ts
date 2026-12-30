import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

const FIRST_LAUNCH_PROMPT_KEY = 'chikha_notif_prompted_v1';

export function isNativeNotificationsSupported(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

function nextNotificationId(): number {
  return (Math.floor(Date.now() + Math.random() * 1000) % 2147483646) + 1;
}

function truncateNotificationBody(text: string, maxLen = 120): string {
  const cleaned = text
    .replace(/```[\s\S]*?```/g, '[code block]')
    .replace(/[`*_#>\[\]]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return 'Your AI response is ready.';
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trimEnd()}…`;
}

export async function requestNotificationPermissionOnFirstLaunch(): Promise<boolean> {
  if (!isNativeNotificationsSupported()) {
    return false;
  }

  try {
    const alreadyPrompted =
      typeof window !== 'undefined' &&
      window.localStorage.getItem(FIRST_LAUNCH_PROMPT_KEY) === '1';

    const current = await LocalNotifications.checkPermissions();
    if (current.display === 'granted') {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(FIRST_LAUNCH_PROMPT_KEY, '1');
      }
      return true;
    }

    if (alreadyPrompted) {
      return false;
    }

    if (typeof window !== 'undefined') {
      window.localStorage.setItem(FIRST_LAUNCH_PROMPT_KEY, '1');
    }

    const requested = await LocalNotifications.requestPermissions();
    return requested.display === 'granted';
  } catch (err) {
    console.warn('[Notifications] Permission check failed:', err);
    return false;
  }
}

export async function notifyAiResponseReady(
  title: string,
  rawBody: string,
): Promise<boolean> {
  if (!isNativeNotificationsSupported()) {
    return false;
  }

  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') {
      return false;
    }

    await LocalNotifications.schedule({
      notifications: [
        {
          id: nextNotificationId(),
          title,
          body: truncateNotificationBody(rawBody),
          schedule: { at: new Date(Date.now() + 250) },
        },
      ],
    });
    return true;
  } catch (err) {
    console.warn('[Notifications] Failed to schedule notification:', err);
    return false;
  }
}

export async function sendTestNotification(): Promise<{
  ok: boolean;
  message: string;
}> {
  if (!isNativeNotificationsSupported()) {
    return {
      ok: false,
      message:
        'Local notifications run inside the Capacitor Android app. The web version continues working normally.',
    };
  }

  try {
    let perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') {
      perm = await LocalNotifications.requestPermissions();
    }

    if (perm.display !== 'granted') {
      return {
        ok: false,
        message:
          'Notification permission was denied. Enable notifications for CHIKHA AI in Android Settings.',
      };
    }

    await LocalNotifications.schedule({
      notifications: [
        {
          id: nextNotificationId(),
          title: 'CHIKHA AI STUDIO',
          body: 'Test notification received! You will be alerted when AI replies finish in the background.',
          schedule: { at: new Date(Date.now() + 500) },
        },
      ],
    });

    return {
      ok: true,
      message: 'Test notification scheduled! Watch your notification shade.',
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'Unable to send test notification.',
    };
  }
}
