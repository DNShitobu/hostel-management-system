import Link from "next/link";
import { search, searchInput } from "@/lib/listings";
import { money } from "@/lib/rules";

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  // Ignore empty boxes and anything malformed typed into the address bar.
  const filled = Object.fromEntries(Object.entries(raw).filter(([, v]) => typeof v === "string" && v !== ""));
  const filters = searchInput.safeParse(filled).success ? filled : {};
  const results = await search(filters);

  return (
    <>
      {raw.deleted && <p role="status" className="notice-good">Your account has been deleted.</p>}
      <h1>Find a room near campus</h1>
      <form className="stack" action="/">
        <label>
          Area, school or hostel name
          <input name="q" defaultValue={filters.q} />
        </label>
        <div className="grid grid-cols-3 gap-2">
          <label>
            Most GH₵
            <input name="maxPrice" inputMode="numeric" defaultValue={filters.maxPrice} />
          </label>
          <label>
            For
            <select name="gender" defaultValue={filters.gender ?? ""}>
              <option value="">Anyone</option>
              <option value="FEMALE">Female</option>
              <option value="MALE">Male</option>
            </select>
          </label>
          <label>
            In a room
            <select name="capacity" defaultValue={filters.capacity ?? ""}>
              <option value="">Any</option>
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </label>
        </div>
        <button className="button">Search</button>
      </form>

      <p className="hint" role="status">
        {results.length === 0 ? "No vacant rooms match. Try removing a filter." : `${results.length} found`}
      </p>
      {results.map((p) => (
        <Link key={p.id} href={`/listings/${p.id}`} className="card">
          {p.photoId && <img src={`/files/${p.photoId}`} alt="" className="h-40 w-full rounded-lg object-cover" />}
          <h2>{p.name}</h2>
          <span className="hint">{[p.area, p.nearSchool].filter(Boolean).join(", ")}</span>
          <span className="flex justify-between gap-3">
            <strong>From {money(p.fromPesewas)}</strong>
            <strong className="text-brand">{p.vacancy}</strong>
          </span>
        </Link>
      ))}
    </>
  );
}
