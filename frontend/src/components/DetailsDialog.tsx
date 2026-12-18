import { useRef, useEffect } from "react";
import { X, Accessibility } from "lucide-react";
import { useCatalog } from "../catalog/CatalogProvider";
export default function DetailsDialog() {
  const { selected, open } = useCatalog();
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
        <Accessibility />
        <h2 id="title">О проекте «Шанс»</h2>
        <p>
          Помогаем абитуриентам Беларуси найти подходящие условия обучения. Все
          выбранные условия проверяются в одном корпусе. Место занятий уточняйте
          в приёмной комиссии.
        </p>
        <p>
          Избранное хранится в личном кабинете. Кнопка с глазом открывает
          настройки цвета, размера текста и элементов интерфейса.
        </p>
      </dialog>
    </>
  );
}
