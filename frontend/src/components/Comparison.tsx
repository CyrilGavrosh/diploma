import { useRef } from "react";
import { Scale, X } from "lucide-react";
import { useCatalog } from "../catalog/CatalogProvider";
export default function Comparison() {
  const { data, compare, setCompare } = useCatalog();
  const dialog = useRef<HTMLDialogElement>(null);
  if (!data || !compare.length) return null;
  const buildings = data.items.filter((b) => compare.includes(b.institution));
  return (
    <>
      <aside className="compare">
        <Scale />
        <span>{compare.length} из 3</span>
        <button
          disabled={compare.length < 2}
          onClick={() => dialog.current?.showModal()}
        >
          {compare.length === 1 ? "Выберите ещё одно" : "Сравнить"}
        </button>
        <button aria-label="Очистить сравнение" onClick={() => setCompare([])}>
          <X />
        </button>
      </aside>
      <dialog
        className="comparison"
        ref={dialog}
        aria-labelledby="compareTitle"
      >
        <button
          className="close"
          aria-label="Закрыть"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        <h2 id="compareTitle">Сравнение корпусов</h2>
        <p>
          Показаны все корпуса выбранных учреждений, включая те, которые не
          прошли фильтры.
        </p>
        <div className="tableWrap" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th>Учреждение и корпус</th>
                {data.features.map((f) => (
                  <th key={f}>{f}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {buildings.map((b) => (
                <tr key={b.id}>
                  <th scope="row">
                    {b.kind} «{b.name}»
                    <small>
                      {b.city}, {b.address}
                    </small>
                  </th>
                  {data.features.map((f) => (
                    <td key={f} data-yes={b.conditions[f]}>
                      {b.conditions[f] == null
                        ? "Нет данных"
                        : b.conditions[f]
                          ? "Есть"
                          : "Нет"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </dialog>
    </>
  );
}
