import type { NotificationPermissionStatus } from '../types'

export function getNotificationPermissionStatus(): NotificationPermissionStatus {
  if (!('Notification' in window)) return 'unsupported'
  if (Notification.permission === 'default') return 'not-asked'
  return Notification.permission
}

export function canSendNotifications() {
  return getNotificationPermissionStatus() === 'granted'
}

export async function requestNotificationPermission(): Promise<NotificationPermissionStatus> {
  if (!('Notification' in window)) return 'unsupported'
  const permission = await Notification.requestPermission()
  return permission === 'default' ? 'not-asked' : permission
}

export function sendBrowserNotification(title: string, body: string, options?: NotificationOptions) {
  if (!canSendNotifications()) return false
  try {
    new Notification(title, { body, icon: '/favicon.svg', ...options })
    return true
  } catch {
    return false
  }
}
