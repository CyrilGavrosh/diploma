import DisplayPanel from "../ui/DisplayPanel";
import {
  GraduationCap,
  Heart,
  Menu,
  UserRound,
  ShieldCheck,
} from "lucide-react";
import { useCatalog } from "../catalog/CatalogProvider";
export default function Header() {
  const {
    canApply,
    user,
    page,
    ask,
    cabinet,
    menu,
    only,
    reset,
    showMap,
    go,
    open,
    nav,
    saved,
    favs,
  } = useCatalog();

  return (
    <>
      <a
        className="skip"
        href="#content"
        onClick={(e) => {
          e.preventDefault();
          const main = document.querySelector("main");
          if (main) {
            main.tabIndex = -1;
            main.focus();
            main.scrollIntoView();
          }
        }}
      >
        К основному содержимому
      </a>
      <header
        id="top"
        onKeyDown={(e) => {
          if (e.key === "Escape" && menu) {
            nav(false);
            e.currentTarget
              .querySelector<HTMLButtonElement>(".mobile")
              ?.focus();
          }
        }}
      >
        <div className="wrap bar">
          <a className="brand" href="/" aria-label="Шанс, главная">
            <i>
              <GraduationCap />
            </i>
            Шанс
          </a>
          <nav
            id="site-nav"
            onBlur={(event) => {
              if (
                menu &&
                event.relatedTarget instanceof Element &&
                !event.currentTarget.contains(event.relatedTarget) &&
                !event.relatedTarget.closest(".mobile")
              )
                nav(false);
            }}
            aria-label="Основная навигация"
            className={menu ? "visible" : ""}
          >
            <button
              onClick={() => {
                only(false);
                reset();
                showMap(false);
                go("top");
              }}
            >
              Главная
            </button>
            <button
              onClick={() => {
                only(false);
                showMap(false);
                go("results");
              }}
            >
              Учреждения
            </button>
            <button
              onClick={() => {
                only(false);
                showMap(true);
                go("results");
              }}
            >
              Карта
            </button>
            <button
              onClick={() => {
                open(-1);
                nav(false);
              }}
            >
              О проекте
            </button>
          </nav>
          <div className="actions">
            <DisplayPanel />
            {canApply && (
              <button
                aria-label="Избранное"
                className="saved"
                aria-pressed={saved}
                onClick={() => {
                  if (!user) {
                    ask("login");
                    return;
                  }
                  reset();
                  only(!saved);
                  go("results");
                }}
              >
                <Heart />
                <span>Избранное</span>
                {favs.length || ""}
              </button>
            )}
            {!((user?.administrator || user?.moderator) && page === -1) && (
              <button
                className="accountLink"
                aria-label={
                  user?.administrator
                    ? "Управление"
                    : user?.moderator
                      ? "Модерация"
                      : user
                        ? "Личный кабинет"
                        : "Войти"
                }
                onClick={() => (user ? cabinet() : ask("login"))}
              >
                {user?.moderator ? <ShieldCheck /> : <UserRound />}
                <span>
                  {user?.administrator
                    ? "Управление"
                    : user?.moderator
                      ? "Модерация"
                      : user
                        ? "Кабинет"
                        : "Войти"}
                </span>
              </button>
            )}
            <button
              className="mobile"
              aria-label="Меню"
              aria-expanded={menu}
              aria-controls="site-nav"
              onClick={() => {
                nav(!menu);
                if (!menu)
                  requestAnimationFrame(() =>
                    document
                      .querySelector<HTMLButtonElement>("#site-nav button")
                      ?.focus(),
                  );
              }}
            >
              <Menu />
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
