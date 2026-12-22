const express = require('express');
const router = express.Router();

const User = require('../models/User');
const Ticket = require('../models/Ticket');
const Review = require('../models/Review');
// Loaded so Mongoose knows these models when we populate them.
require('../models/Tour');
require('../models/Artist');
require('../models/Venue');
const { requireAuth } = require('../middleware/auth');

// Every route here is for the logged-in user only.
// The user id always comes from the verified JWT (req.user.id), never from the URL or body.
router.use(requireAuth);

// ─────────────────────────────────────────────
// GET /api/me/profile
// Returns the logged-in user's account details. The password is never selected.
// ─────────────────────────────────────────────
router.get('/profile', async (req, res) => {
  try {
    const user = await User.findById(req.user.id)
      .select('username email role createdAt')
      .lean();

    if (!user) {
      return res.status(404).json({ success: false, message: 'Account not found.' });
    }

    return res.status(200).json({ success: true, data: user });
  } catch (error) {
    console.error('GET /api/me/profile error:', error);
    return res.status(500).json({ success: false, message: 'Server error loading your profile.' });
  }
});

// ─────────────────────────────────────────────
// GET /api/me/tickets
// One entry per ticket (each seat is stored as its own Ticket document).
// Tour, artist, venue, and concert details are attached for the dashboard.
// ─────────────────────────────────────────────
router.get('/tickets', async (req, res) => {
  try {
    const tickets = await Ticket.find({ user: req.user.id })
      .sort({ purchaseDate: -1 })
      .populate({
        path: 'tour',
        select: 'title year status artist concerts',
        populate: [
          { path: 'artist', select: 'name type' },
          { path: 'concerts.venue', select: 'name city country' }
        ]
      })
      .lean();

    const data = tickets.map((t) => {
      const tour = t.tour || null;
      // Ticket.concertId matches Tour.concerts[].concertId (not the subdocument _id).
      const concert = tour && Array.isArray(tour.concerts)
        ? tour.concerts.find((c) => String(c.concertId) === String(t.concertId)) || null
        : null;

      return {
        _id: t._id,
        purchaseDate: t.purchaseDate,
        seatCategory: t.seatCategory,
        status: t.status,
        totalPaid: t.totalPaid,
        tour: tour
          ? { _id: tour._id, title: tour.title, year: tour.year, status: tour.status, artist: tour.artist || null }
          : null,
        concert: concert
          ? { date: concert.date, status: concert.status, venue: concert.venue || null }
          : null
      };
    });

    return res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    console.error('GET /api/me/tickets error:', error);
    return res.status(500).json({ success: false, message: 'Server error loading your tickets.' });
  }
});

// ─────────────────────────────────────────────
// GET /api/me/reviews
// Reviews saved with this user's id (see Stage 3 for how reviews get linked).
// ─────────────────────────────────────────────
router.get('/reviews', async (req, res) => {
  try {
    const reviews = await Review.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .populate('tour', 'title year')
      .populate('artist', 'name')
      .lean();

    return res.status(200).json({ success: true, count: reviews.length, data: reviews });
  } catch (error) {
    console.error('GET /api/me/reviews error:', error);
    return res.status(500).json({ success: false, message: 'Server error loading your reviews.' });
  }
});

module.exports = router;