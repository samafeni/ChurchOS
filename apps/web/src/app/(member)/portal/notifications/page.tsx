'use client';

import { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { Container, Card, CardBody, EmptyState, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { cn } from '@/lib/utils';

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

export default function NotificationsPage() {
  const { portalFetch } = usePortalApi();
  const [notifications, setNotifications] = useState<NotificationItem[] | null>(null);

  async function reload() {
    const data = await portalFetch<NotificationItem[]>('/notifications/me');
    setNotifications(data);
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function markRead(id: string) {
    await portalFetch(`/notifications/${id}/read`, { method: 'PATCH' });
    await reload();
  }

  if (!notifications) {
    return (
      <Container className="flex justify-center py-24">
        <Spinner label="Loading notifications" />
      </Container>
    );
  }

  return (
    <Container className="py-8">
      <h1 className="font-display text-2xl font-semibold text-ink">Notifications</h1>

      {notifications.length === 0 ? (
        <div className="mt-6">
          <EmptyState icon={<Bell className="h-8 w-8 text-ink-faint" />} title="You're all caught up" />
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-2">
          {notifications.map((notification) => (
            <Card key={notification.id} className={cn(!notification.readAt && 'border-l-4 border-l-gold')}>
              <CardBody
                className="flex cursor-pointer items-start justify-between gap-4"
                onClick={() => !notification.readAt && markRead(notification.id)}
              >
                <div>
                  <p className="font-medium text-ink">{notification.title}</p>
                  <p className="text-sm text-ink-soft">{notification.body}</p>
                  <p className="mt-1 text-xs text-ink-faint">{new Date(notification.createdAt).toLocaleDateString('en-GB')}</p>
                </div>
                {!notification.readAt && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-gold-600" aria-label="Unread" />}
              </CardBody>
            </Card>
          ))}
        </div>
      )}
    </Container>
  );
}
