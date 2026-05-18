import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Notification } from './notification.entity';

export type NotificationSummary = {
  id: string;
  title: string;
  text: string;
  kind: string;
  relatedOperationId: string | null;
  read: boolean;
  createdAt: Date;
};

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private readonly repo: Repository<Notification>,
  ) {}

  private toSummary(n: Notification): NotificationSummary {
    return {
      id: n.id,
      title: n.title,
      text: n.text,
      kind: n.kind,
      relatedOperationId: n.relatedOperationId,
      read: n.readAt !== null,
      createdAt: n.createdAt,
    };
  }

  async list(recipientId: string, limit = 20): Promise<NotificationSummary[]> {
    const take = Math.max(1, Math.min(limit, 100));
    const rows = await this.repo.find({
      where: { recipientId },
      order: { createdAt: 'DESC' },
      take,
    });
    return rows.map((r) => this.toSummary(r));
  }

  async unreadCount(recipientId: string): Promise<{ count: number }> {
    const count = await this.repo.count({
      where: { recipientId, readAt: IsNull() },
    });
    return { count };
  }

  async markRead(
    recipientId: string,
    notificationId: string,
  ): Promise<NotificationSummary> {
    const row = await this.repo.findOne({ where: { id: notificationId } });
    if (!row || row.recipientId !== recipientId) {
      throw new NotFoundException('Nincs ilyen értesítés.');
    }
    if (!row.readAt) {
      row.readAt = new Date();
      await this.repo.save(row);
    }
    return this.toSummary(row);
  }

  async markAllRead(recipientId: string): Promise<{ updated: number }> {
    const res = await this.repo
      .createQueryBuilder()
      .update(Notification)
      .set({ readAt: () => 'NOW()' })
      .where('recipient_id = :rid AND read_at IS NULL', { rid: recipientId })
      .execute();
    return { updated: res.affected ?? 0 };
  }

  async create(args: {
    recipientId: string;
    title: string;
    text: string;
    kind?: string;
    relatedOperationId?: string | null;
  }): Promise<void> {
    try {
      await this.repo.save(
        this.repo.create({
          recipientId: args.recipientId,
          title: args.title,
          text: args.text,
          kind: args.kind ?? 'info',
          relatedOperationId: args.relatedOperationId ?? null,
        }),
      );
    } catch {
      // Notifications are best-effort; never fail the parent action.
    }
  }
}
