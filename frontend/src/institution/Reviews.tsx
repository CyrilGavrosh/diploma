import { MessageSquare, CornerDownRight } from "lucide-react";
import type { SiteDetails } from "./types";
export function Timestamp({ value }: { value: string }) {
  return (
    <time dateTime={value}>
      {new Date(value).toLocaleString("ru-RU", {
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Europe/Minsk",
      })}{" "}
      · Минск
    </time>
  );
}
export function Reviews({
  reviews,
  name,
  office = false,
}: {
  reviews: SiteDetails["reviews"];
  name: string;
  office?: boolean;
}) {
  return (
    <div className="reviewFeed">
      {!reviews.length && (
        <div className="noReviews">
          <MessageSquare />
          Пока нет опубликованных отзывов
        </div>
      )}
      {reviews.map((r) => (
        <article key={r.id}>
          <div className="byline">
            <b>Абитуриент</b>
            <Timestamp value={r.created_at} />
          </div>
          <p>{r.text}</p>
          {r.replies.map((reply) => (
            <div key={reply.id} className="officialReply">
              <div className="byline">
                <b>
                  <CornerDownRight /> {reply.signature || "Представитель"} ·{" "}
                  {name}
                </b>
                <Timestamp value={reply.created_at} />
              </div>
              <p>{reply.text}</p>
              {office && (
                <small>
                  {reply.status === "pending"
                    ? "На модерации"
                    : reply.status === "published"
                      ? "Опубликовано"
                      : "Отклонено"}
                </small>
              )}
            </div>
          ))}
        </article>
      ))}
    </div>
  );
}
