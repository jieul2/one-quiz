import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, User } from "@/lib/auth";
import dbConnect from "@/lib/mongodb";

/**
 * GET /api/questions/revisions/seen
 * 로그인 계정이 이미 확인한 문항 수정 이력 지문(questionId::updatedAt) 목록 조회
 */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const userEmail = session?.user?.email;
    if (!userEmail) {
      return NextResponse.json({ seenKeys: [] }, { status: 200 });
    }

    await dbConnect();
    const user = (await User.findOne({ email: userEmail })
      .select("seenQuestionRevisions")
      .lean()) as { seenQuestionRevisions?: string[] } | null;

    return NextResponse.json({
      seenKeys: Array.isArray(user?.seenQuestionRevisions) ? user.seenQuestionRevisions : [],
    });
  } catch (error) {
    console.error("GET /api/questions/revisions/seen error:", error);
    return NextResponse.json({ seenKeys: [] }, { status: 500 });
  }
}

/**
 * POST /api/questions/revisions/seen
 * 로그인 계정의 확인 완료된 문항 수정 이력 지문 저장 (다른 PC/기기에서도 1회성 보장)
 */
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    const userEmail = session?.user?.email;
    if (!userEmail) {
      return NextResponse.json({ success: false, guest: true }, { status: 200 });
    }

    const body = await req.json();
    const keys = Array.isArray(body?.keys)
      ? body.keys.filter((k: unknown): k is string => typeof k === "string" && k.trim().length > 0)
      : [];

    if (keys.length === 0) {
      return NextResponse.json({ success: true }, { status: 200 });
    }

    await dbConnect();
    await User.findOneAndUpdate(
      { email: userEmail },
      { $addToSet: { seenQuestionRevisions: { $each: keys } } },
    );

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error("POST /api/questions/revisions/seen error:", error);
    return NextResponse.json({ error: "확인 내역 저장 실패" }, { status: 500 });
  }
}
