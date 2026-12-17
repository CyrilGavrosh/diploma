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
      <main className="wrap">
        <SearchHero />
        <Results />
        <Guide />
      </main>
      <DetailsDialog />
      <Comparison />
    </CatalogProvider>
  );
}
