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
    </CatalogProvider>
  );
}
function Content() {
  const { page } = useCatalog();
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
