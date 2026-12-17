import Account from "./account/Account";
import AuthDialog from "./account/AuthDialog";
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
      <Content />
      <DetailsDialog />
      <AuthDialog />
    </CatalogProvider>
  );
}
function Content() {
  const { page } = useCatalog();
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
