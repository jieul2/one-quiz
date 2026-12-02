import { EventEmitter } from "events";

export interface NotificationStreamPayload {
  scope: "user" | "admin_feedback";
  recipientEmail?: string;
  reason?: string;
}

declare global {
  var __onequiz_notification_emitter__: EventEmitter | undefined;
}

if (!global.__onequiz_notification_emitter__) {
  global.__onequiz_notification_emitter__ = new EventEmitter();
  global.__onequiz_notification_emitter__.setMaxListeners(0);
}

export const notificationEmitter: EventEmitter = global.__onequiz_notification_emitter__;

/**
 * 특정 사용자의 알림 목록/배지 변동 실시간 브로드캐스트
 */
export function emitNotificationChange(recipientEmail?: string | null, reason = "update") {
  const normalized = recipientEmail?.trim().toLowerCase();
  if (!normalized) return;
  const payload: NotificationStreamPayload = {
    scope: "user",
    recipientEmail: normalized,
    reason,
  };
  notificationEmitter.emit("notification_change", payload);
}

/**
 * 관리자 미확인 피드백/오류신고 배지 변동 실시간 브로드캐스트
 */
export function emitAdminFeedbackChange(reason = "feedback_update") {
  const payload: NotificationStreamPayload = {
    scope: "admin_feedback",
    reason,
  };
  notificationEmitter.emit("notification_change", payload);
}
