import type { GiveawayItem } from '../types/giveaway';

export type NotificationStatus = 'granted' | 'denied' | 'default' | 'unsupported';

export function getNotificationPermission(): NotificationStatus {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationStatus> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission;
  }
}

async function dispatchSystemNotification(title: string, body: string, tag: string, url?: string): Promise<boolean> {
  if (getNotificationPermission() !== 'granted') return false;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag,
          data: { url },
        });
        return true;
      }
    }

    const notif = new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag,
    });
    if (url) {
      notif.onclick = () => {
        window.focus();
      };
    }
    return true;
  } catch {
    return false;
  }
}

export async function notifyNewGiveaways(newItems: GiveawayItem[]): Promise<boolean> {
  if (newItems.length === 0) return false;
  if (newItems.length === 1) {
    const item = newItems[0];
    return dispatchSystemNotification(
      `New ${item.platform} Drop: ${item.gameTitle}`,
      `${item.region} · ${item.sourceName}`,
      `drop-${item.id}`,
      item.threadUrl
    );
  }

  return dispatchSystemNotification(
    `${newItems.length} New Game Key Drops Found`,
    newItems.slice(0, 3).map((i) => i.gameTitle).join(', '),
    `drop-batch-${Date.now()}`,
    newItems[0]?.threadUrl
  );
}

export async function sendTestNotification(): Promise<boolean> {
  return dispatchSystemNotification(
    'Legion Drop Radar Alerts Active',
    'You will receive a lightweight notification whenever a new Lenovo Legion game key drop is posted.',
    'drop-radar-test'
  );
}
