import { bingoPublicationStopped } from "@/lib/bingo-publication";
import { FieldValue } from "firebase-admin/firestore";
import { unstable_cache } from "next/cache";
import { getAdminDb } from "@/lib/firebase-admin";
import { bingoEvent, readBingoConfig } from "@/lib/bingo-test-server";
import { getActiveEvent, eventCollection, eventDocs, LEGACY_EVENT_ID, todayQuiz } from "@/lib/events";
import { defaultSettings } from "@/lib/settings";
import { getSocialFeed } from "@/lib/social";
import { ensureSeptember2026Quizzes } from "@/lib/september-2026-quizzes";
import { ACTIVE, serialize, todaySeoul } from "@/lib/utils";

export { defaultSettings } from "@/lib/settings";

export async function getSettings() {
  const adminDb = getAdminDb();
  const snap = await adminDb.doc("config/settings").get();
  const settings = { ...defaultSettings, ...(snap.exists ? snap.data() : {}) };
  if (settings.intro === "동료에게 따뜻한 칭찬을 전하고 행운의 주인공이 되어 보세요.") {
    settings.intro = defaultSettings.intro;
  }
  return settings;
}

async function publicData(includeFallback: typeof getOtherPublicData) {
  const bingo = await bingoEvent("live").get();
  const config = readBingoConfig(bingo.data(), "live");
  if (config.status === "active" && !bingoPublicationStopped(config)) {
    return serialize({
      event: { id: bingo.id, type: "bingo", status: "active" },
      settings: { ...defaultSettings, ...config, id: bingo.id, type: "bingo", showResults: false },
      quiz: null, employees: [], praises: [], socialPosts: [], prizes: [], results: [],
      stats: { employeeCount: 0, praiseCount: 0, todayAttendance: 0 },
    });
  }
  return includeFallback();
}

async function getOtherPublicData() {
  const adminDb = getAdminDb();
  const settings = await getActiveEvent();
  if (settings.type === "quiz") await ensureSeptember2026Quizzes(settings.id);
  const praiseQuery = settings.id === LEGACY_EVENT_ID
    ? adminDb.collection("praises").orderBy("createdAt", "desc").limit(20)
    : eventCollection(settings.id, "praises").orderBy("createdAt", "desc").limit(20);
  const attendanceQuery = settings.id === LEGACY_EVENT_ID
    ? adminDb.collection("attendance").where("date", "==", todaySeoul())
    : eventCollection(settings.id, "attendance").where("date", "==", todaySeoul());
  const praiseCountQuery = settings.id === LEGACY_EVENT_ID
    ? adminDb.collection("praises").count()
    : eventCollection(settings.id, "praises").count();
  const [employeesSnap, praisesSnap, praiseCountSnap, prizeDocs, eventResultSnap, legacyResultSnap, attendanceSnap, quiz, socialFeed] = await Promise.all([
    settings.type === "praise" || settings.type === "instagram" ? adminDb.collection("employees").where("status", "==", ACTIVE).get() : Promise.resolve(null),
    settings.type === "praise" ? praiseQuery.get() : Promise.resolve(null),
    settings.type === "praise" ? praiseCountQuery.get() : Promise.resolve(null),
    eventDocs(settings.id, "prizes"),
    eventCollection(settings.id, "meta").doc("currentResult").get(),
    settings.id === LEGACY_EVENT_ID ? adminDb.doc("config/currentResult").get() : Promise.resolve(null),
    attendanceQuery.get(),
    settings.type === "quiz" ? todayQuiz(settings.id) : Promise.resolve(null),
    settings.type === "instagram" ? getSocialFeed(settings.id) : Promise.resolve({ socialPosts: [], socialHasMore: false, socialCursor: "", socialTotal: 0 }),
  ]);
  const currentResultSnap = eventResultSnap.exists ? eventResultSnap : legacyResultSnap;

  const employees = employeesSnap?.docs.map((doc) => ({ id: doc.id, ...doc.data() })) || [];
  const praiseDocs = praisesSnap?.docs || [];
  const praises = praiseDocs
    .filter((doc) => doc.data().status === "게시")
    .map((doc) => {
      const row = doc.data();
      return {
        id: doc.id,
        targetName: row.targetName,
        content: row.content,
        createdAt: row.createdAt,
      };
    })
    .sort((a: any, b: any) => b.createdAt?.toMillis?.() - a.createdAt?.toMillis?.())
    .slice(0, 20);
  const prizes = prizeDocs
    .filter((doc) => doc.data().active !== false)
    .map((doc) => ({ id: doc.id, ...doc.data() }))
    .sort((a: any, b: any) => Number(a.order || 999) - Number(b.order || 999));
  const results = settings.showResults && currentResultSnap?.exists
    ? (currentResultSnap.data()?.results || [])
    : [];

  return serialize({
    settings,
    event: { id: settings.id, type: settings.type, status: settings.status },
    quiz,
    employees,
    praises,
    ...socialFeed,
    prizes,
    results,
    stats: { employeeCount: employees.length, praiseCount: praiseCountSnap?.data().count || 0, todayAttendance: attendanceSnap.size },
  });
}

// Public data contains several full-collection queries. Share the result between
// visitors for a short window so a traffic spike does not exhaust Firestore reads.
const getCachedOtherPublicData = unstable_cache(getOtherPublicData, ["public-event-fallback"], {
  revalidate: 30,
  tags: ["public-event-data"],
});

export const getPublicData = () => publicData(getOtherPublicData);
export const getCachedPublicData = () => publicData(getCachedOtherPublicData);

export async function logAdmin(action: string, target = "", detail = "") {
  const adminDb = getAdminDb();
  await adminDb.collection("adminLogs").add({ action, target, detail, createdAt: FieldValue.serverTimestamp() });
}
