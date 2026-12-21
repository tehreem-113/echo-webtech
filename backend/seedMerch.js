// Additive merchandise seed. SAFE BY DESIGN:
//   - never deletes or updates anything, only inserts products whose name does not exist yet
//   - reads ONLY SEED_MONGO_URI (it deliberately ignores MONGO_URI so it cannot hit the shared DB by accident)
//   - refuses MongoDB Atlas hosts unless the database name ends in _test, _dev or _sandbox
//   - prints the target database and does nothing until you pass --yes
//
// Usage (from /backend):
//   SEED_MONGO_URI="mongodb://127.0.0.1:27017/echo_merch_dev" node seedMerch.js          (dry run)
//   SEED_MONGO_URI="mongodb://127.0.0.1:27017/echo_merch_dev" node seedMerch.js --yes    (insert)
const mongoose = require('mongoose');
require('dotenv').config();

const MerchItem = require('./models/MerchItem');
const Artist = require('./models/Artist');

const PRODUCTS = [
  { name: 'SYNK Tour Tee',          artistName: 'AESPA', category: 'Apparel',    price: 35,    sizeStock: [{ size: 'S', stock: 5 }, { size: 'M', stock: 10 }, { size: 'L', stock: 8 }, { size: 'XL', stock: 3 }], description: 'Soft cotton tee printed with the SYNK: PARALLEL LINE tour artwork.' },
  { name: 'Parallel Line Hoodie',   artistName: 'AESPA', category: 'Apparel',    price: 68.5,  sizeStock: [{ size: 'M', stock: 10 }, { size: 'L', stock: 10 }, { size: 'XL', stock: 5 }], description: 'Heavyweight black hoodie with embroidered tour mark.' },
  { name: 'AESPA Official Lightstick', artistName: 'AESPA', category: 'Lightstick', price: 49.99, stock: 60, sizes: [],               description: 'Official lightstick with synced concert lighting modes.' },
  { name: 'Supernova Photo Album',  artistName: 'AESPA', category: 'Album',      price: 28,    stock: 100, sizes: [],                  description: 'Photobook edition with photocards and a folded poster.' },
  { name: 'IU Palette Album',       artistName: 'IU',    category: 'Album',      price: 24.5,  stock: 80, sizes: [],                   description: 'Collector edition of the Palette album with lyric booklet.' },
  { name: 'IU Concert Poster',      artistName: 'IU',    category: 'Poster',     price: 15,    stock: 120, sizes: [],                  description: 'Matte A2 concert poster, shipped in a protective tube.' },
  { name: 'ECHO Tour Tote Bag',     artistName: null,    category: 'Accessory',  price: 18,    stock: 75, sizes: [],                   description: 'Canvas tote with the ECHO world tour logo.' },
  { name: 'Limited Enamel Pin Set', artistName: null,    category: 'Accessory',  price: 12.99, stock: 0,  sizes: [],                   description: 'Set of three enamel pins. Currently sold out.' }
];

const isAtlas = (uri) => /mongodb\.net|mongodb\+srv:/i.test(uri);
const dbNameOf = (uri) => {
  const m = uri.match(/^mongodb(?:\+srv)?:\/\/[^/]+\/([^/?]*)/i);
  return m && m[1] ? decodeURIComponent(m[1]) : '';
};

(async () => {
  const uri = process.env.SEED_MONGO_URI;
  const confirmed = process.argv.includes('--yes');

  if (!uri) {
    console.error('SEED_MONGO_URI is not set. Example: SEED_MONGO_URI="mongodb://127.0.0.1:27017/echo_merch_dev" node seedMerch.js');
    process.exit(1);
  }
  const dbName = dbNameOf(uri);
  if (!dbName) {
    console.error('SEED_MONGO_URI must include a database name (…/echo_merch_dev).');
    process.exit(1);
  }
  if (isAtlas(uri) && !/_(test|dev|sandbox)$/i.test(dbName)) {
    console.error(`Refusing to run: "${dbName}" is on MongoDB Atlas and its name does not end in _test, _dev or _sandbox.`);
    process.exit(1);
  }

  console.log(`Target database : ${dbName}`);
  console.log(`Mode            : ${confirmed ? 'INSERT (--yes)' : 'DRY RUN (add --yes to insert)'}`);

  try {
    await mongoose.connect(uri);
    let inserted = 0;
    let skipped = 0;

    for (const p of PRODUCTS) {
      const exists = await MerchItem.exists({ name: p.name });
      if (exists) { console.log(`  skip    ${p.name} (already exists)`); skipped += 1; continue; }

      let artist = null;
      if (p.artistName) {
        const a = await Artist.findOne({ name: p.artistName }).select('_id').lean();
        artist = a ? a._id : null;
        if (!a) console.log(`  note    artist "${p.artistName}" not found; "${p.name}" will have no artist`);
      }

      if (!confirmed) { console.log(`  would add ${p.name}`); continue; }

      const { artistName, ...fields } = p;
      await MerchItem.create({ ...fields, artist, active: true, imageUrl: '' });
      console.log(`  added   ${p.name}`);
      inserted += 1;
    }

    console.log(confirmed ? `Done. Inserted ${inserted}, skipped ${skipped}.` : 'Dry run finished. Nothing was written.');
  } catch (err) {
    console.error('Seeding failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();