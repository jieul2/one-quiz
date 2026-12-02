import { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  notificationEmitter,
  type NotificationStreamPayload,
} from "@/lib/notificationEmitter";

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const userEmail = session?.user?.email?.trim().toLowerCase();

  if (!userEmail) {
    return new Response(JSON.stringify({ error: "인증이 필요합니다." }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const isAdmin = session?.user?.role === "admin";
  const responseStream = new TransformStream();
  const writer = responseStream.writable.getWriter();
  const encoder = new TextEncoder();

  let isClosed = false;
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  const cleanup = () => {
    if (isClosed) return;
    isClosed = true;
    if (heartbeat) {
      clearInterval(heartbeat);
      heartbeat = null;
    }
    notificationEmitter.off("notification_change", onNotificationChange);
    try {
      writer.close();
    } catch {
      // ignore
    }
  };

  const safeWrite = async (text: string) => {
    if (isClosed) return;
    try {
      await writer.write(encoder.encode(text));
    } catch {
      cleanup();
    }
  };

  const onNotificationChange = (payload: NotificationStreamPayload) => {
    if (isClosed) return;
    if (payload.scope === "user" && payload.recipientEmail === userEmail) {
      safeWrite(
        `data: ${JSON.stringify({
          type: "notifications",
          reason: payload.reason || "update",
          ts: Date.now(),
        })}\n\n`,
      );
      return;
    }

    if (payload.scope === "admin_feedback" && isAdmin) {
      safeWrite(
        `data: ${JSON.stringify({
          type: "feedback",
          reason: payload.reason || "feedback_update",
          ts: Date.now(),
        })}\n\n`,
      );
    }
  };

  notificationEmitter.on("notification_change", onNotificationChange);
  safeWrite(": connected\n\n");

  heartbeat = setInterval(() => {
    safeWrite(": ping\n\n");
  }, 20000);

  req.signal.addEventListener("abort", cleanup);

  return new Response(responseStream.readable, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
