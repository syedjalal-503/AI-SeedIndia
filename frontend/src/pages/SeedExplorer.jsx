
import { useMemo, useState } from "react";
import {
  Search,
  Sprout,
  MapPin,
  ArrowUpRight,
  Filter,
  ShieldAlert,
} from "lucide-react";
import "./SeedExplorer.css";

const seedData = [
  {
    id: 1,
    name: "Kalanamak",
    crop: "Rice",
    region: "Uttar Pradesh",
    description: "Traditional aromatic rice variety.",
    status: "Needs verification",
  },
  {
    id: 2,
    name: "Navara",
    crop: "Rice",
    region: "Kerala",
    description: "Traditional rice landrace.",
    status: "Needs verification",
  },
  {
    id: 3,
    name: "Pokkali",
    crop: "Rice",
    region: "Kerala",
    description: "Traditional rice associated with Kerala's coastal farming system.",
    status: "Needs verification",
  },
  {
    id: 4,
    name: "Mapillai Samba",
    crop: "Rice",
    region: "Tamil Nadu",
    description: "Traditional rice variety from Tamil Nadu.",
    status: "Needs verification",
  },
];

export default function SeedExplorer() {
  const [search, setSearch] = useState("");
  const [cropFilter, setCropFilter] = useState("All");

  const filteredSeeds = useMemo(() => {
    return seedData.filter((seed) => {
      const matchesSearch =
        seed.name.toLowerCase().includes(search.toLowerCase()) ||
        seed.region.toLowerCase().includes(search.toLowerCase());

      const matchesCrop =
        cropFilter === "All" || seed.crop === cropFilter;

      return matchesSearch && matchesCrop;
    });
  }, [search, cropFilter]);

  return (
    <div className="seed-explorer">
      <div className="seed-page-heading">
        <div>
          <p className="eyebrow">TRADITIONAL SEED DATABASE</p>
          <h1>Seed Explorer 🌱</h1>
          <p>
            Discover traditional Indian seed varieties and explore their
            regional associations.
          </p>
        </div>

        <div className="seed-count">
          <Sprout size={19} />
          <span>{filteredSeeds.length} records shown</span>
        </div>
      </div>

      <div className="seed-filter-panel">
        <div className="seed-search">
          <Search size={19} />
          <input
            type="text"
            placeholder="Search by seed name or region..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="crop-filter">
          <Filter size={18} />
          <select
            value={cropFilter}
            onChange={(e) => setCropFilter(e.target.value)}
          >
            <option value="All">All crops</option>
            <option value="Rice">Rice</option>
          </select>
        </div>
      </div>

      <div className="seed-results-heading">
        <h2>Seed varieties</h2>
        <span>Prototype records · Source verification pending</span>
      </div>

      {filteredSeeds.length > 0 ? (
        <div className="seed-cards-grid">
          {filteredSeeds.map((seed) => (
            <article className="seed-card" key={seed.id}>
              <div className="seed-card-top">
                <div className="seed-card-icon">
                  <Sprout size={25} />
                </div>
                <span className="verification-tag">
                  <ShieldAlert size={13} />
                  {seed.status}
                </span>
              </div>

              <p className="seed-crop-label">{seed.crop} VARIETY</p>
              <h3>{seed.name}</h3>
              <p className="seed-description">{seed.description}</p>

              <div className="seed-region">
                <MapPin size={16} />
                <span>{seed.region}, India</span>
              </div>

              <div className="seed-card-footer">
                <span>Evidence record not yet attached</span>
                <ArrowUpRight size={17} />
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-seeds">
          <Sprout size={30} />
          <h3>No matching seeds found</h3>
          <p>Try another seed name or region.</p>
          <button
            onClick={() => {
              setSearch("");
              setCropFilter("All");
            }}
          >
            Clear filters
          </button>
        </div>
      )}

      <div className="seed-data-note">
        <ShieldAlert size={19} />
        <div>
          <strong>About these records</strong>
          <p>
            These are starter examples for the frontend prototype. Their
            detailed traits, geographic distribution and climate tolerance
            have not yet been verified against source documents. No climate
            suitability claim is made.
          </p>
        </div>
      </div>
    </div>
  );
}
