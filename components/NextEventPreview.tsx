import Link from "next/link";
import { seoulTime } from "@/lib/wish-publication";

export default function NextEventPreview({ startsAt, adminPreview = false }: {
  startsAt: string;
  adminPreview?: boolean;
}) {
  const time = seoulTime(startsAt);
  const date = Number.isFinite(time) ? new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul", month: "long", day: "numeric", weekday: "long",
    hour: "numeric", minute: "2-digit",
  }).format(time) : null;
  const Container = adminPreview ? "section" : "main";
  const Heading = adminPreview ? "h4" : "h1";

  return <Container className="panel" style={{
    margin: adminPreview ? "16px auto 0" : "12vh auto 24px",
    width: adminPreview ? "min(620px, 100%)" : "min(620px, 92%)",
    padding: "clamp(24px, 6vw, 56px)",
    textAlign: "center",
  }}>
    <p>다음 이벤트 예고</p>
    <Heading>2027 소원 나무 정원</Heading>
    {date
      ? <p><strong><time dateTime={startsAt + ":00+09:00"}>{date}</time></strong>에 열려요.</p>
      : <p>게시 시작 일시를 입력하면 여기에 표시됩니다.</p>}
    <p>새해에 이루고 싶은 소원을 적고, 나만의 소원 나무를 키워 보세요.</p>
    <p>오늘의 선택 빙고에 함께해 주셔서 감사합니다!</p>
    {!adminPreview && <Link href="/?admin=1">관리자</Link>}
  </Container>;
}
