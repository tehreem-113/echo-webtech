const Tour = require('../models/Tour');
const Artist = require('../models/Artist');
const MerchItem = require('../models/MerchItem');
const Review = require('../models/Review');

async function buildSiteContext({ query = '', routeContext = 'Home', role = 'fan' }) {
  const [tours, artists, merch, recentReviews] = await Promise.all([
    Tour.find().populate('artist', 'name').limit(12).lean(),
    Artist.find().select('name genre debutYear').limit(12).lean(),
    MerchItem.find().select('name category price stock').limit(15).lean(),
    Review.find().sort({ createdAt: -1 }).limit(10).select('rating sentiment comment aiTags').lean()
  ]);

  return JSON.stringify({
    routeContext,
    userRole: role,
    query,
    tours: tours.map(t => ({
      title: t.title,
      artist: t.artist?.name || 'Unknown',
      year: t.year,
      status: t.status,
      concerts: (t.concerts || []).map(c => ({
        date: c.date, price: c.ticketPrice, availableTickets: c.availableTickets, status: c.status
      }))
    })),
    artists,
    merch,
    recentReviews
  });
}

module.exports = { buildSiteContext };