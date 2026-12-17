import { useRef, useEffect } from "react";
import { X, Accessibility } from "lucide-react";
import { useCatalog } from "../catalog/CatalogProvider";
export default function DetailsDialog() {
  const { selected, open, current, data } = useCatalog();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (selected) dialog.current?.showModal();
  }, [selected]);
  return (
    <>
      <dialog ref={dialog} onClose={() => open(0)} aria-labelledby="title">
        <button
          className="close"
          aria-label="Закрыть"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        {current ? (
          <>
            <h2 id="title">
              {current.kind} «{current.name}»
            </h2>
            <p>{current.description}</p>
            <p>
              Специальности учреждения —{" "}
              {current.specialties.join(", ") || "нет данных"}
            </p>
            {data?.items
              .filter((x) => x.institution === selected)
              .map((b) => (
                <section key={b.id}>
                  <h3>
                    {b.city}, {b.address}
                  </h3>
                  {data.features.map((x) => (
                    <p key={x}>
                      {x} —{" "}
                      {b.conditions[x] == null
                        ? "нет данных"
                        : b.conditions[x]
                          ? "есть"
                          : "нет"}
                    </p>
                  ))}
                </section>
              ))}
            {current.website?.startsWith("https://") && (
              <a href={current.website}>Сайт учреждения</a>
            )}
          </>
        ) : (
          <>
            <Accessibility />
            <h2 id="title">О проекте «Шанс»</h2>
            <p>
              Помогаем абитуриентам Беларуси найти подходящие условия обучения.
              Все выбранные условия проверяются в одном корпусе. Место занятий
              уточняйте в приёмной комиссии.
            </p>
            <p>
              Избранное хранится в этом браузере. Кнопка с глазом включает
              повышенную контрастность.
            </p>
          </>
        )}
      </dialog>
    </>
  );
}
