import { MapPinned, Heart, Scale, ArrowUp, GraduationCap } from "lucide-react";
import { useCatalog } from "../catalog/CatalogProvider";
export default function Guide() {
  const { canApply, user, ask, go, open, only, showMap, reset } = useCatalog();
  return (
    <>
      <section className="guide" id="guide">
        <h2>Как выбрать место учёбы</h2>
        <div>
          <section>
            <MapPinned />
            <h3>Проверьте адрес</h3>
            <p>
              У одного вуза может быть несколько корпусов. Уточните, в каком
              проходят занятия.
            </p>
            <button
              onClick={() => {
                showMap(true);
                go("results");
              }}
            >
              Открыть карту →
            </button>
          </section>
          <section>
            <Scale />
            <h3>Сравните условия</h3>
            <p>
              Нажмите «Сравнить» на двух или трёх карточках. В таблице будет
              отдельная строка для каждого корпуса.
            </p>
            <button onClick={() => go("results")}>К учреждениям →</button>
          </section>
          {canApply && (
            <section>
              <Heart />
              <h3>Сохраните варианты</h3>
              <p>
                Нажмите на сердце, чтобы вернуться к подборке позже. Избранное
                сохранится в личном кабинете.
              </p>
              <button
                onClick={() => {
                  if (!user) {
                    ask("login");
                    return;
                  }
                  reset();
                  only(true);
                  go("results");
                }}
              >
                Моё избранное →
              </button>
            </section>
          )}
        </div>
      </section>
      <footer>
        <a className="brand" href="#top">
          <GraduationCap />
          Шанс
        </a>
        <button onClick={() => open(-1)}>О проекте</button>
        <button onClick={() => go("top")}>
          Наверх <ArrowUp />
        </button>
      </footer>
    </>
  );
}
