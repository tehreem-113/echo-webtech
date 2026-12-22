// backend/seedPakistan.js
// ADDITIVE seed: adds artists, venues and tours. It never deletes or updates existing data.
// Anything whose name or title already exists is skipped.
//
// Usage (from the backend folder):
//   node seedPakistan.js        -> dry run, shows what would be added
//   node seedPakistan.js --yes  -> actually inserts
const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
require('dotenv').config();
const mongoose = require('mongoose');
const Artist = require('./models/Artist');
const Venue = require('./models/Venue');
const Tour = require('./models/Tour');

// 1) Artists -----------------------------------------------------------
// Replace the descriptions with your own wording.
const ARTISTS = [
  { name: 'Atif Aslam', type: 'soloist', agency: 'Independent', members: [],
    description: 'Demo bio: Pakistani pop and playback singer.' },
  { name: 'Arooj Aftab', type: 'soloist', agency: 'Independent', members: [],
    description: 'Demo bio: Pakistani vocalist blending classical and contemporary sounds.' },
  { name: 'Ali Zafar', type: 'soloist', agency: 'Independent', members: [],
    description: 'Demo bio: Pakistani singer, songwriter and actor.' }
];

// 2) Venues -------------------------------------------------------------
// coords are [longitude, latitude]. These are approximate city centres; adjust if you like.
const VENUES = [
  { name: 'Lahore Demo Arena', city: 'Lahore', country: 'Pakistan', capacity: 8000, coords: [74.35, 31.52] },
  { name: 'Karachi Demo Hall', city: 'Karachi', country: 'Pakistan', capacity: 5000, coords: [67.01, 24.86] },
  { name: 'Islamabad Demo Centre', city: 'Islamabad', country: 'Pakistan', capacity: 6000, coords: [73.05, 33.68] }
];

// 3) Tours --------------------------------------------------------------
// Each concert refers to a venue by its name above. Prices are in USD (the site shows $).
const TOURS = [
  {
    title: 'Atif Aslam: Demo Live Tour', artist: 'Atif Aslam', year: 2027, status: 'Upcoming',
    concerts: [
      { venue: 'Lahore Demo Arena', date: '2027-03-15T19:00:00+05:00', availableTickets: 8000, ticketPrice: 30, setlist: ['Song One', 'Song Two'] },
      { venue: 'Karachi Demo Hall', date: '2027-04-02T19:00:00+05:00', availableTickets: 5000, ticketPrice: 30, setlist: ['Song One'] }
    ]
  },
  {
    title: 'Arooj Aftab: Demo Live Tour', artist: 'Arooj Aftab', year: 2027, status: 'Upcoming',
    concerts: [
      { venue: 'Islamabad Demo Centre', date: '2027-05-10T19:30:00+05:00', availableTickets: 6000, ticketPrice: 35, setlist: ['Song One', 'Song Two'] }
    ]
  },
  {
    title: 'Ali Zafar: Demo Live Tour', artist: 'Ali Zafar', year: 2027, status: 'Upcoming',
    concerts: [
      { venue: 'Lahore Demo Arena', date: '2027-06-20T19:00:00+05:00', availableTickets: 8000, ticketPrice: 28, setlist: ['Song One'] }
    ]
  }
];

const confirmed = process.argv.includes('--yes');

(async () => {
  if (!process.env.MONGO_URI) {
    console.error('MONGO_URI is not set in backend/.env');
    process.exit(1);
  }
  console.log(`Mode: ${confirmed ? 'INSERT (--yes)' : 'DRY RUN (add --yes to insert)'}`);

  try {
    await mongoose.connect(process.env.MONGO_URI);

    // Artists
    const artistIds = {};
    for (const a of ARTISTS) {
      const found = await Artist.findOne({ name: a.name }).lean();
      if (found) { artistIds[a.name] = found._id; console.log(`  skip   artist ${a.name} (exists)`); continue; }
      if (!confirmed) { console.log(`  would  add artist ${a.name}`); continue; }
      const created = await Artist.create(a);
      artistIds[a.name] = created._id;
      console.log(`  added  artist ${a.name}`);
    }

    // Venues
    const venueIds = {};
    for (const v of VENUES) {
      const found = await Venue.findOne({ name: v.name, city: v.city }).lean();
      if (found) { venueIds[v.name] = found._id; console.log(`  skip   venue ${v.name} (exists)`); continue; }
      if (!confirmed) { console.log(`  would  add venue ${v.name}`); continue; }
      const created = await Venue.create({
        name: v.name, city: v.city, country: v.country, capacity: v.capacity,
        location: { type: 'Point', coordinates: v.coords }
      });
      venueIds[v.name] = created._id;
      console.log(`  added  venue ${v.name}`);
    }

    // Tours
    for (const t of TOURS) {
      const found = await Tour.findOne({ title: t.title }).lean();
      if (found) { console.log(`  skip   tour ${t.title} (exists)`); continue; }
      if (!confirmed) { console.log(`  would  add tour ${t.title}`); continue; }

      const artistId = artistIds[t.artist];
      if (!artistId) throw new Error(`Artist "${t.artist}" not found for tour "${t.title}"`);

      const concerts = t.concerts.map((c) => {
        const venueId = venueIds[c.venue];
        if (!venueId) throw new Error(`Venue "${c.venue}" not found for tour "${t.title}"`);
        return {
          venue: venueId,
          date: new Date(c.date),
          availableTickets: c.availableTickets,
          ticketPrice: c.ticketPrice,
          setlist: c.setlist
        };
      });

      await Tour.create({ title: t.title, artist: artistId, year: t.year, status: t.status, concerts });
      console.log(`  added  tour ${t.title}`);
    }

    console.log(confirmed ? 'Done.' : 'Dry run finished. Nothing was written.');
  } catch (err) {
    console.error('Seeding failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();