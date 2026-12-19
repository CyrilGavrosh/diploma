import MailPage from "./account/MailPage";
import Account from "./account/Account";
import AuthPage from "./account/AuthPage";
import InstitutionPage from "./institution/InstitutionPage";
import { useCatalog } from "./catalog/CatalogProvider";
import Guide from "./components/Guide";
import Comparison from "./components/Comparison";
import { CatalogProvider } from "./catalog/CatalogProvider";
import Header from "./components/Header";
import SearchHero from "./components/SearchHero";
import Results from "./components/Results";
import DetailsDialog from "./components/DetailsDialog";
export default function App() {
  return (
    <CatalogProvider>
      <Header />
      <div id="content">
        <Content />
      </div>
      <DetailsDialog />
      <AccountError />
    </CatalogProvider>
  );
}
function Content() {
  const { page } = useCatalog();
  if (page === -4) return <MailPage key={location.pathname} />;
  if (page === -2 || page === -3)
    return <AuthPage key={page} signup={page === -3} />;
  if (page === -1) return <Account />;
  return page ? (
    <InstitutionPage key={page} id={page} />
  ) : (
    <>
      {" "}
      <main className="wrap">
        <SearchHero />
        <Results />
        <Guide />
      </main>
      <Comparison />
    </>
  );
}

function AccountError() {
  const { problem, page, report } = useCatalog();
  return page >= -1 && problem ? (
    <div className="accountAlert" role="alert">
      {problem}
      <button onClick={() => report("")}>Закрыть</button>
    </div>
  ) : null;
}
