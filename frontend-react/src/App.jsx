import { useEffect, useMemo, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL
  || (import.meta.env.PROD ? "/api" : "http://localhost:8000/api");
const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

const daysFromNow = (days, hours = 0) =>
  new Date(Date.now() + days * 86400000 + hours * 3600000).toISOString();

const sampleOrganizations = [
  { id: 1, name: "Juniper & Rye", role: "donor", address: "Indiranagar, Bengaluru", city: "Bengaluru", latitude: 12.9784, longitude: 77.6408, email: "hello@juniperrye.com", phone: "+91 80 5550 0182", capacity_kg: 0 },
  { id: 2, name: "The Good Plate Foundation", role: "ngo", address: "Basavanagudi, Bengaluru", city: "Bengaluru", latitude: 12.9435, longitude: 77.5681, email: "team@goodplate.org", phone: "+91 80 5550 0104", capacity_kg: 75, verified: true },
  { id: 3, name: "Bengaluru Food Share", role: "ngo", address: "Koramangala, Bengaluru", city: "Bengaluru", latitude: 12.9352, longitude: 77.6245, email: "hello@ctfoodshare.org", phone: "+91 80 5550 0143", capacity_kg: 120, verified: true },
  { id: 4, name: "Kindred Kitchen", role: "donor", address: "Malleshwaram, Bengaluru", city: "Bengaluru", latitude: 13.0035, longitude: 77.5705, email: "hi@kindredkitchen.com", phone: "+91 80 5550 0199", capacity_kg: 0 },
];

const sampleDonations = [
  { id: 1001, donor: 1, donorName: "Juniper & Rye", title: "Fresh lunch bowls", foodType: "Prepared meals", quantityKg: 18, servings: 52, expiresAt: daysFromNow(0, 8), pickupBy: daysFromNow(0, 4), address: "Indiranagar, Bengaluru", city: "Bengaluru", latitude: 12.9784, longitude: 77.6408, status: "available", createdAt: daysFromNow(-0.2) },
  { id: 1002, donor: 4, donorName: "Kindred Kitchen", title: "Bakery end-of-day box", foodType: "Bakery", quantityKg: 9, servings: 30, expiresAt: daysFromNow(0, 10), pickupBy: daysFromNow(0, 5), address: "Malleshwaram, Bengaluru", city: "Bengaluru", latitude: 13.0035, longitude: 77.5705, status: "reserved", volunteerName: "Maya Rao", createdAt: daysFromNow(-0.5) },
  { id: 1003, donor: 1, donorName: "Juniper & Rye", title: "Seasonal produce crate", foodType: "Produce", quantityKg: 24, servings: 40, expiresAt: daysFromNow(1), pickupBy: daysFromNow(0, 11), address: "Indiranagar, Bengaluru", city: "Bengaluru", latitude: 12.9784, longitude: 77.6408, status: "delivered", createdAt: daysFromNow(-1) },
  { id: 1004, donor: 4, donorName: "Kindred Kitchen", title: "Vegetarian dinner trays", foodType: "Prepared meals", quantityKg: 14, servings: 36, expiresAt: daysFromNow(0, 9), pickupBy: daysFromNow(0, 6), address: "Malleshwaram, Bengaluru", city: "Bengaluru", latitude: 13.0035, longitude: 77.5705, status: "available", createdAt: daysFromNow(-1.5) },
];

const sampleVolunteers = [
  { id: 1, name: "Maya Rao", phone: "+91 90000 00131", email: "maya@example.org", is_available: false },
  { id: 2, name: "Arjun Rao", phone: "+91 90000 00127", email: "arjun@example.org", is_available: true },
];

const navItems = [
  { label: "Overview", icon: "◫" },
  { label: "Donations", icon: "♧" },
  { label: "Partners", icon: "⌂" },
  { label: "Volunteers", icon: "♙" },
  { label: "Impact reports", icon: "▥" },
];

function fromApiDonation(item) {
  return {
    id: item.id,
    donor: item.donor,
    donorName: item.donor_name,
    title: item.title,
    foodType: item.food_type,
    quantityKg: Number(item.quantity_kg),
    servings: item.servings,
    expiresAt: item.expires_at,
    pickupBy: item.pickup_by,
    address: item.address,
    city: item.city,
    latitude: item.latitude,
    longitude: item.longitude,
    status: item.status,
    assignedNgo: item.assigned_ngo,
    assignedNgoName: item.assigned_ngo_name,
    volunteer: item.volunteer,
    volunteerName: item.volunteer_name,
    createdAt: item.created_at,
    events: item.events || [],
  };
}

async function api(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || Object.values(body).flat().join(" ") || `Request failed (${response.status})`);
  }
  return response.status === 204 ? null : response.json();
}

function Icon({ children, className = "" }) {
  return <span aria-hidden="true" className={`icon ${className}`}>{children}</span>;
}

function App() {
  const [activePage, setActivePage] = useState("Overview");
  const [donations, setDonations] = useState(sampleDonations);
  const [organizations, setOrganizations] = useState(sampleOrganizations);
  const [volunteers, setVolunteers] = useState(sampleVolunteers);
  const [selectedCity, setSelectedCity] = useState("Bengaluru");
  const [openTopMenu, setOpenTopMenu] = useState("");
  const [notice, setNotice] = useState("");
  const [modal, setModal] = useState("");
  const [selectedDonation, setSelectedDonation] = useState(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [recommendations, setRecommendations] = useState([]);
  const [busy, setBusy] = useState(false);
  const cityOptions = useMemo(() => {
    const cities = [...new Set(donations.map((item) => item.city?.trim()).filter(Boolean))].sort();
    return cities.includes(selectedCity) ? cities : [selectedCity, ...cities].sort();
  }, [donations, selectedCity]);
  const cityDonations = useMemo(
    () => donations.filter((item) => sameCity(item.city, selectedCity)),
    [donations, selectedCity],
  );
  const cityOrganizations = useMemo(
    () => organizations.filter((item) => sameCity(item.city, selectedCity)),
    [organizations, selectedCity],
  );

  useEffect(() => {
    let active = true;
    Promise.all([
      api("/donations/"),
      api("/organizations/"),
      api("/volunteers/"),
    ]).then(([donationData, organizationData, volunteerData]) => {
      if (!active) return;
      setDonations(donationData.map(fromApiDonation));
      setOrganizations(organizationData);
      setVolunteers(volunteerData);
    }).catch(() => {
      if (active) setNotice("Could not connect to the FoodBridge API. Start Django to load live data.");
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(""), 3800);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    function closeMenus(event) {
      if (event.key === "Escape") setOpenTopMenu("");
    }
    window.addEventListener("keydown", closeMenus);
    return () => window.removeEventListener("keydown", closeMenus);
  }, []);

  const metrics = useMemo(() => {
    const delivered = cityDonations.filter((item) => item.status === "delivered");
    return {
      meals: delivered.reduce((total, item) => total + item.servings, 0),
      rescued: delivered.reduce((total, item) => total + item.quantityKg, 0),
      active: cityDonations.filter((item) => ["available", "reserved"].includes(item.status)).length,
      partners: cityOrganizations.filter((item) => item.role === "ngo").length,
    };
  }, [cityDonations, cityOrganizations]);

  const filteredDonations = useMemo(() => cityDonations.filter((item) => {
    const matchesStatus = filter === "all" || item.status === filter;
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || `${item.title} ${item.donorName} ${item.foodType} ${item.address}`.toLowerCase().includes(query);
    return matchesStatus && matchesSearch;
  }), [cityDonations, filter, search]);

  async function createDonation(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const donor = organizations.find((item) => String(item.id) === form.get("donor"));
    if (!donor) {
      setNotice("Register a food donor before posting a donation.");
      return;
    }
    const values = {
      donor: donor.id,
      city: form.get("city").trim(),
      title: form.get("title"),
      food_type: form.get("food_type"),
      quantity_kg: Number(form.get("quantity_kg")),
      servings: Number(form.get("servings")),
      expires_at: new Date(form.get("expires_at")).toISOString(),
      pickup_by: new Date(form.get("pickup_by")).toISOString(),
      address: form.get("address"),
      latitude: Number(form.get("latitude")),
      longitude: Number(form.get("longitude")),
    };
    setBusy(true);
    try {
      const item = await api("/donations/", { method: "POST", body: JSON.stringify(values) });
      setDonations((current) => [fromApiDonation(item), ...current]);
      setModal("");
      setNotice("Donation posted — neighbors can discover it now.");
    } catch (error) {
      setNotice(error.message || "Could not post donation. Check that the API is running.");
    } finally {
      setBusy(false);
    }
  }

  async function registerOrganization(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values = {
      name: form.get("name"),
      role: form.get("role"),
      email: form.get("email"),
      phone: form.get("phone"),
      address: form.get("address"),
      city: form.get("city").trim(),
      latitude: Number(form.get("latitude")),
      longitude: Number(form.get("longitude")),
      capacity_kg: Number(form.get("capacity_kg") || 0),
    };
    setBusy(true);
    try {
      const item = await api("/organizations/", { method: "POST", body: JSON.stringify(values) });
      setOrganizations((current) => [...current, item]);
      setModal("");
      setNotice(`${item.name} is registered on FoodBridge.`);
    } catch (error) {
      setNotice(error.message || "Could not register this organization.");
    } finally {
      setBusy(false);
    }
  }

  async function registerVolunteer(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values = Object.fromEntries(["name", "phone", "email"].map((key) => [key, form.get(key)]));
    setBusy(true);
    try {
      const item = await api("/volunteers/", { method: "POST", body: JSON.stringify(values) });
      setVolunteers((current) => [...current, item]);
      setModal("");
      setNotice(`${item.name} joined the volunteer team.`);
    } catch (error) {
      setNotice(error.message || "Could not register this volunteer.");
    } finally {
      setBusy(false);
    }
  }

  async function findMatches(donation) {
    setSelectedDonation(donation);
    setRecommendations([]);
    setModal("recommendations");
    setBusy(true);
    try {
      const result = await api("/recommendations/", {
        method: "POST",
        body: JSON.stringify({
          latitude: donation.latitude,
          longitude: donation.longitude,
          quantity_kg: donation.quantityKg,
          pickup_by: donation.pickupBy,
        }),
      });
      setRecommendations(result.recommendations);
    } catch (error) {
      setNotice(error.message || "Could not load NGO recommendations.");
    } finally {
      setBusy(false);
    }
  }

  async function assignPickup(event) {
    event.preventDefault();
    if (!selectedDonation) return;
    const form = new FormData(event.currentTarget);
    const volunteerId = Number(form.get("volunteer"));
    const ngoId = form.get("ngo") ? Number(form.get("ngo")) : null;
    setBusy(true);
    try {
      const item = await api(`/donations/${selectedDonation.id}/assign/`, {
        method: "POST",
        body: JSON.stringify({ volunteer_id: volunteerId, ngo_id: ngoId }),
      });
      setDonations((current) => current.map((entry) => entry.id === item.id ? fromApiDonation(item) : entry));
      setVolunteers((current) => current.map((volunteer) => volunteer.id === volunteerId ? { ...volunteer, is_available: false } : volunteer));
      setModal("");
      setNotice("Pickup assigned. The donation is now being tracked.");
    } catch (error) {
      setNotice(error.message || "Could not assign this pickup.");
    } finally {
      setBusy(false);
    }
  }

  async function advancePickup(donation) {
    const nextStatus = donation.status === "reserved" ? "picked_up" : "delivered";
    try {
      const item = await api(`/donations/${donation.id}/update_status/`, {
        method: "POST",
        body: JSON.stringify({ status: nextStatus, note: nextStatus === "delivered" ? "Delivered to the community" : "Collected from donor" }),
      });
      setDonations((current) => current.map((entry) => entry.id === item.id ? fromApiDonation(item) : entry));
      setNotice(nextStatus === "delivered" ? "Delivery complete — impact updated." : "Pickup confirmed.");
    } catch (error) {
      setNotice(error.message || "Could not update pickup status.");
    }
  }

  function showDonationModal(donation) {
    setSelectedDonation(donation);
    setModal("tracking");
  }

  const pageTitle = activePage === "Overview" ? "Good food, going further." : activePage;
  const isDonationsPage = ["Donations", "Overview"].includes(activePage);
  const donors = organizations.filter((item) => item.role === "donor");
  const availableVolunteers = volunteers.filter((item) => item.is_available);
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" onClick={(event) => { event.preventDefault(); setActivePage("Overview"); }}>
          <span className="brand-mark"><span>f</span></span>
          <span className="brand-name">foodbridge<span>.</span></span>
        </a>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="main-nav" aria-label="Main navigation">
          {navItems.map((item) => (
            <button key={item.label} aria-label={item.label} title={item.label} className={`nav-item ${activePage === item.label ? "active" : ""}`} onClick={() => setActivePage(item.label)}>
              <Icon>{item.icon}</Icon><span>{item.label}</span>
              {item.label === "Donations" && <span className="nav-count">{metrics.active}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card">
            <span className="help-spark">✳</span>
            <strong>Every meal matters.</strong>
            <p>A little good goes a long way in your neighborhood.</p>
            <span className="help-note">You’ve helped rescue <b>{metrics.rescued} kg</b> of food.</span>
          </div>
          <button className="profile-button" onClick={() => setActivePage("Partners")}>
            <span className="avatar">FB</span>
            <span className="profile-copy"><b>FoodBridge {selectedCity}</b><small>Community workspace</small></span>
            <span className="profile-more">···</span>
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumbs"><button onClick={() => setActivePage("Overview")}>Workspace</button><b>/</b><strong aria-current="page">{activePage}</strong></div>
          <div className="topbar-actions">
            <div className="topbar-menu-wrap">
              <button className="city-pill" aria-expanded={openTopMenu === "location"} aria-haspopup="menu" onClick={() => setOpenTopMenu(openTopMenu === "location" ? "" : "location")}>
                <span className="status-dot" /> {selectedCity}, India <span className="chevron">⌄</span>
              </button>
              {openTopMenu === "location" && <div className="topbar-menu location-menu" role="menu" aria-label="Select donation city">
                <div className="topbar-menu-heading"><b>Donation locations</b><small>Choose a city from posted donations</small></div>
                {cityOptions.map((city) => <button key={city} role="menuitemradio" aria-checked={city === selectedCity} className={`location-option ${city === selectedCity ? "selected" : ""}`} onClick={() => { setSelectedCity(city); setOpenTopMenu(""); }}>
                  <span className="location-option-icon">⌖</span><span>{city}, India</span>{city === selectedCity && <b>✓</b>}
                </button>)}
                {!cityDonations.length && <small className="menu-footnote">No donations are posted in this city yet.</small>}
              </div>}
            </div>
            <div className="topbar-menu-wrap">
              <button className="icon-button notification-button" aria-label="Notifications" aria-expanded={openTopMenu === "notifications"} onClick={() => setOpenTopMenu(openTopMenu === "notifications" ? "" : "notifications")}>♧{metrics.active > 0 && <i />}</button>
              {openTopMenu === "notifications" && <div className="topbar-menu notification-menu" role="dialog" aria-label="Notifications">
                <div className="topbar-menu-heading"><b>Community updates</b><small>{metrics.active} pickups need attention in {selectedCity}</small></div>
                {cityDonations.filter((item) => ["available", "reserved", "picked_up"].includes(item.status)).slice(0, 3).map((item) => <button key={item.id} className="notification-item" onClick={() => { setOpenTopMenu(""); setActivePage("Donations"); }}>
                  <span className={`notification-mark ${item.status}`}>✳</span><span><b>{item.title}</b><small>{item.donorName} · {statusLabel(item.status)}</small></span><span className="notification-arrow">→</span>
                </button>)}
                {!metrics.active && <p className="menu-footnote">You’re all caught up. No active pickups right now.</p>}
                <button className="menu-footer-link" onClick={() => { setOpenTopMenu(""); setActivePage("Donations"); }}>View all donations <b>→</b></button>
              </div>}
            </div>
            <div className="topbar-menu-wrap">
              <button className="top-avatar" aria-label="FoodBridge account menu" aria-expanded={openTopMenu === "profile"} onClick={() => setOpenTopMenu(openTopMenu === "profile" ? "" : "profile")}>FB</button>
              {openTopMenu === "profile" && <div className="topbar-menu profile-menu" role="menu" aria-label="Workspace menu">
                <div className="profile-menu-heading"><span className="avatar">FB</span><span><b>FoodBridge</b><small>{selectedCity} community</small></span></div>
                {[["Partners", "Manage partners"], ["Volunteers", "View volunteers"], ["Impact reports", "Community impact"]].map(([page, label]) => <button key={page} role="menuitem" className="profile-menu-option" onClick={() => { setOpenTopMenu(""); setActivePage(page); }}>{label}<span>→</span></button>)}
              </div>}
            </div>
          </div>
        </header>

        <div className="page-wrap">
          <section className="page-heading">
            <div>
              <div className="eyebrow"><span className="eyebrow-star">✳</span> {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).toUpperCase()}</div>
              <h1>{pageTitle}</h1>
              <p>{activePage === "Overview" ? "Here’s the good happening around your community." : pageDescription(activePage)}</p>
            </div>
            <div className="heading-actions">
              <button className="button button-outline" onClick={() => setModal("organization")}><span>＋</span> Add a partner</button>
              <button className="button button-primary" onClick={() => setModal("donation")}><span>＋</span> Post a donation</button>
            </div>
          </section>

          {activePage === "Overview" && <Overview city={selectedCity} metrics={metrics} donations={cityDonations} organizations={cityOrganizations} onNavigate={setActivePage} onTrack={showDonationModal} onRecommend={findMatches} />}
          {isDonationsPage && activePage === "Donations" && <DonationPage donations={filteredDonations} search={search} setSearch={setSearch} filter={filter} setFilter={setFilter} onTrack={showDonationModal} onRecommend={findMatches} onAdvance={advancePickup} />}
          {activePage === "Partners" && <Partners organizations={cityOrganizations} onRegister={() => setModal("organization")} />}
          {activePage === "Volunteers" && <Volunteers volunteers={volunteers} donations={cityDonations} onRegister={() => setModal("volunteer")} />}
          {activePage === "Impact reports" && <Impact metrics={metrics} donations={cityDonations} />}
        </div>
      </main>

      {notice && <div className="toast" role="status"><span>✳</span>{notice}<button onClick={() => setNotice("")} aria-label="Dismiss">×</button></div>}

      {modal === "donation" && (
        <Modal title="Share good food" subtitle="Tell nearby partners what you have to offer." onClose={() => setModal("")}>
          <form className="modal-form" onSubmit={createDonation}>
            <label>Donor organization<select name="donor" required defaultValue=""><option value="" disabled>Select a restaurant</option>{donors.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
            <label>Donation title<input name="title" placeholder="e.g. Fresh lunch bowls" required maxLength="140" /></label>
            <div className="form-row">
              <label>Food type<select name="food_type" defaultValue="Prepared meals"><option>Prepared meals</option><option>Bakery</option><option>Produce</option><option>Dairy</option><option>Pantry</option><option>Other</option></select></label>
              <label>Quantity (kg)<input name="quantity_kg" type="number" min="0.1" step="0.1" placeholder="12" required /></label>
            </div>
            <div className="form-row">
              <label>Estimated servings<input name="servings" type="number" min="1" placeholder="30" required /></label>
              <label>Pickup by<input name="pickup_by" type="datetime-local" min={localDateTime(0)} defaultValue={localDateTime(4)} required /></label>
            </div>
            <label>Best before<input name="expires_at" type="datetime-local" min={localDateTime(0)} defaultValue={localDateTime(8)} required /></label>
            <label>Donation city<input name="city" defaultValue={selectedCity} placeholder="Bengaluru" required maxLength="80" /></label>
            <label>Pickup address<input name="address" placeholder="Area, Bengaluru" required /></label>
            <div className="form-row">
              <label>Latitude<input name="latitude" type="number" step="any" defaultValue="12.9716" required /></label>
              <label>Longitude<input name="longitude" type="number" step="any" defaultValue="77.5946" required /></label>
            </div>
            {!donors.length && <p className="form-hint">Add a food donor partner before posting a donation.</p>}
            <div className="modal-footer"><button type="button" className="button button-outline" onClick={() => setModal("")}>Cancel</button><button className="button button-primary" disabled={busy || !donors.length}>{busy ? "Posting…" : "Post donation"} <span>→</span></button></div>
          </form>
        </Modal>
      )}

      {modal === "organization" && (
        <Modal title="Welcome a new partner" subtitle="Every good connection starts somewhere." onClose={() => setModal("")}>
          <form className="modal-form" onSubmit={registerOrganization}>
            <label>Organization name<input name="name" placeholder="Your restaurant or nonprofit" required maxLength="140" /></label>
            <label>Partner type<select name="role"><option value="donor">Food donor — restaurant, hotel, event</option><option value="ngo">NGO — food bank, shelter, community group</option></select></label>
            <div className="form-row"><label>Email<input name="email" type="email" required /></label><label>Phone<input name="phone" type="tel" required /></label></div>
            <label>City in India<input name="city" defaultValue={selectedCity} placeholder="Bengaluru" required maxLength="80" /></label>
            <label>Address<input name="address" placeholder="Area, Bengaluru" required /></label>
            <div className="form-row"><label>Latitude<input name="latitude" type="number" step="any" defaultValue="12.9716" required /></label><label>Longitude<input name="longitude" type="number" step="any" defaultValue="77.5946" required /></label></div>
            <label>Food capacity (kg)<input name="capacity_kg" type="number" min="0" defaultValue="0" /><span className="field-note">For NGOs, how much food can you receive per pickup?</span></label>
            <div className="modal-footer"><button type="button" className="button button-outline" onClick={() => setModal("")}>Cancel</button><button className="button button-primary" disabled={busy}>{busy ? "Saving…" : "Register partner"} <span>→</span></button></div>
          </form>
        </Modal>
      )}

      {modal === "volunteer" && (
        <Modal title="Grow the good crew" subtitle="Connect a local volunteer with their next pickup." onClose={() => setModal("")}>
          <form className="modal-form" onSubmit={registerVolunteer}>
            <label>Volunteer name<input name="name" required /></label>
            <label>Email<input name="email" type="email" required /></label>
            <label>Phone<input name="phone" type="tel" required /></label>
            <div className="modal-footer"><button type="button" className="button button-outline" onClick={() => setModal("")}>Cancel</button><button className="button button-primary" disabled={busy}>{busy ? "Saving…" : "Add volunteer"} <span>→</span></button></div>
          </form>
        </Modal>
      )}

      {modal === "recommendations" && selectedDonation && (
        <Modal title="The right neighbors, nearby" subtitle={`Matches for ${selectedDonation.title} · ${selectedDonation.quantityKg} kg`} onClose={() => setModal("")}>
          {busy ? <div className="loading-state"><span className="loading-spinner" />Finding nearby partners…</div> : recommendations.length ? (
            <div className="match-list">{recommendations.map((match, index) => (
              <div className="match-card" key={match.id}>
                <span className={`match-number ${index === 0 ? "top-match" : ""}`}>{String(index + 1).padStart(2, "0")}</span>
                <div className="match-info"><b>{match.name}</b><span>{match.address}</span><small>{match.distance_km} km away · {match.estimated_travel_minutes} min estimated · capacity {match.capacity_kg} kg</small></div>
                <span className="match-score">{match.match_score}%<small>match</small></span>
              </div>
            ))}</div>
          ) : <div className="empty-state"><span>⌂</span><b>No exact match yet</b><p>No verified NGO nearby has the capacity and collection time for this donation.</p><button className="button button-outline" onClick={() => { setModal(""); setActivePage("Partners"); }}>Browse all partners</button></div>}
          {recommendations.length > 0 && <form className="assign-form" onSubmit={assignPickup}>
            <div className="form-row"><label>Assign volunteer<select name="volunteer" required defaultValue=""><option value="" disabled>Choose an available volunteer</option>{availableVolunteers.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label>Receiving NGO<select name="ngo" defaultValue={recommendations[0].id}>{recommendations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label></div>
            {!availableVolunteers.length && <p className="form-hint">No available volunteers yet. Add one from the Volunteers page.</p>}
            <div className="modal-footer"><button type="button" className="button button-outline" onClick={() => setModal("")}>Close</button><button className="button button-primary" disabled={busy || !availableVolunteers.length}>Assign pickup <span>→</span></button></div>
          </form>}
        </Modal>
      )}

      {modal === "tracking" && selectedDonation && <TrackingModal donation={selectedDonation} onClose={() => setModal("")} />}
    </div>
  );
}

function pageDescription(page) {
  return {
    Donations: "A little extra can make someone’s day.",
    Partners: "Good things happen when we work together.",
    Volunteers: "Meet the neighbors moving good food forward.",
    "Impact reports": "Small acts, adding up to a lot of good.",
  }[page];
}

function sameCity(left, right) {
  return String(left || "").trim().toLocaleLowerCase() === String(right || "").trim().toLocaleLowerCase();
}

function localDateTime(hoursAhead) {
  const date = new Date(Date.now() + hoursAhead * 3600000);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function Overview({ city, metrics, donations, organizations, onNavigate, onTrack, onRecommend }) {
  const week = Array.from({ length: 7 }, (_, index) => {
    const day = new Date();
    day.setDate(day.getDate() - 6 + index);
    return {
      label: day.toLocaleDateString("en-US", { weekday: "short" }),
      value: donations.filter((item) => item.status === "delivered" && new Date(item.createdAt).toDateString() === day.toDateString()).reduce((sum, item) => sum + item.quantityKg, 0),
    };
  });
  const maxValue = Math.max(...week.map((item) => item.value), 10);
  const active = donations.filter((item) => ["available", "reserved"].includes(item.status)).slice(0, 4);
  const ngoCount = organizations.filter((item) => item.role === "ngo").length;
  const mapPoints = donations.length ? donations : organizations;
  const centerLatitude = mapPoints.length
    ? mapPoints.reduce((total, item) => total + item.latitude, 0) / mapPoints.length
    : 12.9716;
  const centerLongitude = mapPoints.length
    ? mapPoints.reduce((total, item) => total + item.longitude, 0) / mapPoints.length
    : 77.5946;
  const areaLabels = [...new Set(donations.map((item) => item.address.split(",")[0].trim()))];
  const mapSearchUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`food bank ${city} India`)}`;
  return <>
    <section className="welcome-strip">
      <div className="welcome-icon">✳</div>
      <div className="welcome-copy"><b>A little surplus. A lot of good.</b><span>Your community has rescued {metrics.rescued} kg of food and counting. Keep the good going.</span></div>
      <button onClick={() => onNavigate("Impact reports")}>See your impact <span>→</span></button>
      <span className="welcome-decoration">✳</span>
    </section>
    <section className="stats-grid">
      <StatCard label="Meals shared" value={metrics.meals.toLocaleString()} change="Across your community" icon="♡" tone="green" />
      <StatCard label="Food rescued" value={`${metrics.rescued} kg`} change="Confirmed deliveries" icon="✳" tone="lime" />
      <StatCard label="Active donations" value={String(metrics.active).padStart(2, "0")} change="Ready for a good home" icon="♧" tone="peach" />
      <StatCard label="NGO partners" value={String(ngoCount).padStart(2, "0")} change="Making it happen together" icon="⌂" tone="lavender" />
    </section>
    <div className="dashboard-grid">
      <section className="panel impact-panel">
        <div className="panel-heading"><div><span className="section-kicker">GOOD IN MOTION</span><h2>Rescued this week</h2></div><button className="select-pill">This week <span>⌄</span></button></div>
        <div className="chart-legend"><span><i /> Food rescued <b>kg</b></span><span className="chart-total">{week.reduce((sum, item) => sum + item.value, 0)} kg <small>in the last 7 days</small></span></div>
        <div className="chart-wrap">
          <div className="chart-y-labels"><span>30</span><span>20</span><span>10</span><span>0</span></div>
          <div className="bar-chart">
            {[30, 20, 10, 0].map((tick) => <div key={tick} className="grid-line" style={{ bottom: `${tick / 30 * 100}%` }} />)}
            {week.map((item, index) => <div className="bar-column" key={`${item.label}-${index}`}><div className="bar-track"><span className={`bar-fill ${item.value ? "has-value" : ""}`} style={{ height: `${Math.max(item.value / maxValue * 82, 5)}%` }} /></div><small>{item.label}</small></div>)}
          </div>
        </div>
        <div className="chart-footnote"><span className="footnote-icon">↗</span><span><b>{metrics.meals} meals</b> reached local families through your donations.</span></div>
      </section>
      <section className="panel map-panel">
        <div className="panel-heading"><div><span className="section-kicker">YOUR NEIGHBORHOOD</span><h2>Good, close by</h2></div><a className="text-link" href={mapSearchUrl} target="_blank" rel="noreferrer">Open map ↗</a></div>
        {GOOGLE_MAPS_API_KEY ? <iframe className="google-map-frame" title={`Nearby food partners in ${city}, India`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={`https://www.google.com/maps/embed/v1/search?key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}&q=food+bank&center=${centerLatitude}%2C${centerLongitude}&zoom=13`} /> : <div className="map-illustration">
          <div className="map-road road-one" /><div className="map-road road-two" /><div className="map-road road-three" />
          <span className="map-area area-one">{(areaLabels[0] || city).toUpperCase()}</span><span className="map-area area-two">{(areaLabels[1] || city).toUpperCase()}</span><span className="map-area area-three">{(areaLabels[2] || city).toUpperCase()}</span>
          <span className="map-river" />
          <span className="map-pin pin-one"><i>⌂</i></span><span className="map-pin pin-two"><i>♧</i></span><span className="map-pin pin-three"><i>✳</i></span>
          <span className="map-radius" />
          <a className="map-credit" href={mapSearchUrl} target="_blank" rel="noreferrer">Google Maps ↗</a>
        </div>}
        <div className="map-footer"><span><i className="legend-dot green-dot" /> {ngoCount} NGO partners</span><span><i className="legend-dot orange-dot" /> {metrics.active} open pickups</span><a href={mapSearchUrl} target="_blank" rel="noreferrer">Explore <b>→</b></a></div>
      </section>
    </div>
    <section className="panel donations-panel">
      <div className="panel-heading donation-heading"><div><span className="section-kicker">ON THE MOVE</span><h2>Pickups to keep an eye on <span className="heading-count">{active.length}</span></h2></div><button className="text-link button-link" onClick={() => onNavigate("Donations")}>All donations <b>→</b></button></div>
      <DonationTable donations={active} onTrack={onTrack} onRecommend={onRecommend} compact />
    </section>
    <section className="bottom-note"><span>✳</span><b>Food is too good to waste.</b><i /> Thanks for making today a little brighter.</section>
  </>;
}

function StatCard({ label, value, change, icon, tone }) {
  return <div className={`stat-card tone-${tone}`}><div className="stat-top"><span>{label}</span><span className="stat-icon">{icon}</span></div><strong>{value}</strong><small><span className="stat-trend">↗</span> {change}</small></div>;
}

function DonationPage({ donations, search, setSearch, filter, setFilter, onTrack, onRecommend, onAdvance }) {
  return <section className="panel full-panel">
    <div className="table-toolbar"><div><span className="section-kicker">GOOD FOOD, GOOD NEIGHBORS</span><h2>All donations <span className="heading-count">{donations.length}</span></h2></div><div className="table-controls"><label className="search-box"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search donations..." /></label><select className="filter-select" value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">All status</option><option value="available">Available</option><option value="reserved">Pickup assigned</option><option value="picked_up">Picked up</option><option value="delivered">Delivered</option></select></div></div>
    <DonationTable donations={donations} onTrack={onTrack} onRecommend={onRecommend} onAdvance={onAdvance} />
    {!donations.length && <div className="empty-inline">No donations match those filters yet. Try another search.</div>}
  </section>;
}

function DonationTable({ donations, onTrack, onRecommend, onAdvance, compact = false }) {
  return <div className="table-scroll"><table className="donation-table"><thead><tr><th>FOOD DONATION</th><th>QUANTITY</th><th>BEST BEFORE</th><th>PICKUP</th><th>STATUS</th><th /></tr></thead><tbody>
    {donations.map((item) => <tr key={item.id}>
      <td><div className="food-cell"><span className={`food-thumb ${foodTone(item.foodType)}`}>{foodIcon(item.foodType)}</span><span><b>{item.title}</b><small>{item.donorName} <i>·</i> {item.foodType}</small></span></div></td>
      <td><b className="quantity">{item.quantityKg} kg</b><small className="sub-cell">{item.servings} servings</small></td>
      <td><span className="date-cell">{formatShort(item.expiresAt)}</span><small className="sub-cell">{remaining(item.expiresAt)}</small></td>
      <td><span className="pickup-cell">⌖ {item.address?.split(",")[0] || "Pickup location"}</span><small className="sub-cell">{item.volunteerName ? `With ${item.volunteerName}` : `By ${formatTime(item.pickupBy)}`}</small></td>
      <td><Status status={item.status} /></td>
      <td><div className="row-actions">
        <button className="more-button" onClick={() => onTrack(item)} title="Track donation" aria-label={`Track ${item.title}`}>···</button>
        {!compact && item.status === "available" && <button className="row-text-button" onClick={() => onRecommend(item)}>Find NGO</button>}
        {!compact && ["reserved", "picked_up"].includes(item.status) && <button className="row-text-button" onClick={() => onAdvance(item)}>{item.status === "reserved" ? "Mark picked up" : "Mark delivered"}</button>}
      </div></td>
    </tr>)}
  </tbody></table></div>;
}

function Partners({ organizations, onRegister }) {
  return <section className="partner-grid">{organizations.map((item) => <article className="partner-card" key={item.id}><div className={`partner-avatar ${item.role === "ngo" ? "ngo-avatar" : ""}`}>{item.role === "ngo" ? "⌂" : "✳"}</div><div className="partner-card-heading"><span className={`partner-type ${item.role}`}>{item.role === "ngo" ? "COMMUNITY PARTNER" : "FOOD DONOR"}</span>{item.verified && <span className="verified-mark">✓ Verified</span>}</div><h2>{item.name}</h2><p>⌖ {item.address}</p><div className="partner-contact"><span>{item.email}</span><span>{item.phone}</span></div>{item.role === "ngo" && <div className="capacity-line"><span>Pickup capacity</span><b>{item.capacity_kg} kg</b></div>}</article>)}<button className="add-partner-card" onClick={onRegister}><span>＋</span><b>Bring a good neighbor in</b><small>Register a restaurant, NGO or community group</small></button></section>;
}

function Volunteers({ volunteers, donations, onRegister }) {
  return <><section className="volunteer-summary"><span className="volunteer-big-icon">♙</span><div><span className="section-kicker">COMMUNITY IN MOTION</span><h2>Goodness has wheels.</h2><p>{volunteers.length} neighbors are helping food reach the people who need it.</p></div><div className="volunteer-summary-stat"><b>{volunteers.filter((item) => item.is_available).length}</b><span>available now</span></div></section><section className="volunteer-grid">{volunteers.map((item, index) => <article className="volunteer-card" key={item.id}><div className={`volunteer-avatar avatar-${index % 4}`}>{item.name.split(" ").map((word) => word[0]).slice(0, 2).join("")}</div><div className="volunteer-info"><b>{item.name}</b><span>{item.email}</span><small>{item.phone}</small></div><span className={`availability ${item.is_available ? "available" : "busy"}`}><i />{item.is_available ? "Available" : "On a pickup"}</span><div className="volunteer-pickups">{donations.filter((donation) => donation.volunteerName === item.name && ["reserved", "picked_up"].includes(donation.status)).length} active pickups</div></article>)}<button className="add-partner-card volunteer-add" onClick={onRegister}><span>＋</span><b>Invite a volunteer</b><small>More hands make lighter work.</small></button></section></>;
}

function Impact({ metrics, donations }) {
  const delivered = donations.filter((item) => item.status === "delivered");
  return <><section className="impact-hero"><span className="hero-flower">✳</span><div><span className="section-kicker">YOUR COMMUNITY IMPACT</span><h2>Every rescued meal<br />is a little more hope.</h2><p>Look at what your neighbors have done together.</p></div><div className="hero-meals"><b>{metrics.meals.toLocaleString()}</b><span>meals shared<br />with the community</span></div></section><section className="impact-stats"><StatCard label="Meals shared" value={metrics.meals.toLocaleString()} change="Delivered to local families" icon="♡" tone="green" /><StatCard label="Food rescued" value={`${metrics.rescued} kg`} change="Food kept out of landfill" icon="✳" tone="lime" /><StatCard label="Donations delivered" value={String(delivered.length).padStart(2, "0")} change="Good food found a home" icon="♧" tone="peach" /><StatCard label="Community partners" value={String(metrics.partners).padStart(2, "0")} change="Working together for good" icon="⌂" tone="lavender" /></section><section className="panel impact-list"><div className="panel-heading"><div><span className="section-kicker">THE GOOD THAT GOT THROUGH</span><h2>Recently delivered</h2></div></div><DonationTable donations={delivered} onTrack={() => {}} onRecommend={() => {}} compact /></section></>;
}

function TrackingModal({ donation, onClose }) {
  const events = donation.events?.length ? donation.events : [{ status: "available", note: "Donation posted", created_at: donation.createdAt }, ...(donation.status !== "available" ? [{ status: donation.status, note: donation.volunteerName ? `Pickup with ${donation.volunteerName}` : "Pickup status updated", created_at: donation.createdAt }] : [])];
  return <Modal title="A good deed, tracked." subtitle={`Donation #${donation.id} · ${donation.title}`} onClose={onClose}><div className="tracking-summary"><div className={`food-thumb ${foodTone(donation.foodType)}`}>{foodIcon(donation.foodType)}</div><div><b>{donation.quantityKg} kg · {donation.servings} servings</b><span>{donation.donorName} · {donation.address}</span></div><Status status={donation.status} /></div><div className="timeline">{events.map((event, index) => <div className={`timeline-event ${index === events.length - 1 ? "latest" : ""}`} key={`${event.status}-${event.created_at}`}><span className="timeline-dot">{event.status === "delivered" ? "✓" : "·"}</span><div><b>{statusLabel(event.status)}</b><span>{event.note || statusLabel(event.status)}</span><small>{event.created_at ? new Date(event.created_at).toLocaleString() : ""}</small></div></div>)}</div><div className="tracking-footer"><span>Best before <b>{formatShort(donation.expiresAt)}</b></span><button className="button button-outline" onClick={onClose}>Close</button></div></Modal>;
}

function Modal({ title, subtitle, onClose, children }) {
  useEffect(() => {
    function onKeyDown(event) { if (event.key === "Escape") onClose(); }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-heading"><div><span className="modal-mark">✳</span><h2 id="modal-title">{title}</h2><p>{subtitle}</p></div><button className="modal-close" onClick={onClose} aria-label="Close">×</button></div>{children}</section></div>;
}

function Status({ status }) {
  const states = {
    available: ["Available", "status-available"],
    reserved: ["Pickup assigned", "status-reserved"],
    picked_up: ["Picked up", "status-picked"],
    delivered: ["Delivered", "status-delivered"],
    expired: ["Expired", "status-expired"],
  };
  const [label, className] = states[status] || [status, "status-expired"];
  return <span className={`status-pill ${className}`}><i />{label}</span>;
}

function statusLabel(status) {
  return { available: "Donation posted", reserved: "Pickup assigned", picked_up: "Food picked up", delivered: "Delivered to community", expired: "Donation expired" }[status] || status;
}

function foodTone(foodType = "") {
  return foodType.toLowerCase().includes("bakery") ? "tone-bakery" : foodType.toLowerCase().includes("produce") ? "tone-produce" : "tone-meal";
}

function foodIcon(foodType = "") {
  return foodType.toLowerCase().includes("bakery") ? "🥐" : foodType.toLowerCase().includes("produce") ? "🥬" : "🥗";
}

function formatShort(value) {
  return value ? new Date(value).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "—";
}

function formatTime(value) {
  return value ? new Date(value).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : "—";
}

function remaining(value) {
  const hours = Math.max(0, Math.round((new Date(value) - Date.now()) / 3600000));
  if (hours < 1) return "Less than an hour";
  if (hours < 24) return `${hours} hours left`;
  return `${Math.ceil(hours / 24)} days left`;
}

export default App;
