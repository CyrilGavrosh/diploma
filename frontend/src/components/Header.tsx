import {
  GraduationCap,
  Heart,
  Menu,
  Eye,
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
    contrast,
    access,
    saved,
    favs,
  } = useCatalog();

  return (
    <>
      <header id="top">
        <div className="wrap bar">
          <a className="brand" href="/" aria-label="Шанс, главная">
            <i>
              <GraduationCap />
            </i>
            Шанс
          </a>
          <nav className={menu ? "visible" : ""}>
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
            <button
              aria-label="Повышенная контрастность"
              title="Повышенная контрастность"
              aria-pressed={contrast}
              onClick={() => access(!contrast)}
            >
              <Eye />
            </button>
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
              onClick={() => nav(!menu)}
            >
              <Menu />
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
