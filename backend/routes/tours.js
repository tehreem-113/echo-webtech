const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

const Tour = require('../models/Tour');
const Ticket = require('../models/Ticket');
const Artist = require('../models/Artist');
const { requireAuth, requireFan } = require('../middleware/auth');
// Price multipliers per section (applied to the concert's base ticketPrice)
const SECTION_MULTIPLIER = { VIP: 2, Seated: 1.2, Standing: 1 };
const MAX_QTY = 6;

// ─────────────────────────────────────────────
// GET /api/tours  (public)
// ─────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const tours = await Tour.find()
      .populate('artist', 'name type agency debutYear members description')
      .populate('concerts.venue', 'name city country capacity location');

    res.status(200).json({ success: true, count: tours.length, data: tours });
  } catch (error) {
    console.error('GET /api/tours error:', error);
    res.status(500).json({ success: false, message: 'Server error fetching tours.' });
  }
});

// ─────────────────────────────────────────────
// GET /api/tours/:tourId/concerts/:concertId  (public)
// ─────────────────────────────────────────────
router.get('/:tourId/concerts/:concertId', async (req, res) => {
  try {
    const tour = await Tour.findById(req.params.tourId)
      .populate('artist', 'name type agency debutYear members description')
      .populate('concerts.venue', 'name city country');

    if (!tour) {
      return res.status(404).json({ success: false, message: 'Tour not found.' });
    }

    const concert = tour.concerts.id(req.params.concertId);
    if (!concert) {
      return res.status(404).json({ success: false, message: 'Concert not found within this tour.' });
    }

    res.status(200).json({ success: true, data: { tour, concert } });
  } catch (error) {
    console.error('GET single concert error:', error);
    res.status(500).json({ success: false, message: 'Server error fetching concert.' });
  }
});

// ─────────────────────────────────────────────
// POST /api/tours/:tourId/concerts/:concertId/book  (logged-in fans and admins)
//
// Body: { "seatCategory": "VIP" | "Seated" | "Standing", "quantity": 1..6 }
// User ID comes from the JWT token, never from the request body.
// Runs in one transaction: decrements availableTickets and creates N tickets.
// ─────────────────────────────────────────────
router.post('/:tourId/concerts/:concertId/book', requireAuth, requireFan, async (req, res) => {
  const { tourId, concertId } = req.params;
  const { seatCategory } = req.body;
  const quantity = Number(req.body.quantity || 1);
  const userId = req.user.id;

  // ── Validation ──
  if (!seatCategory || !SECTION_MULTIPLIER[seatCategory]) {
    return res.status(400).json({ success: false, message: 'Choose a valid section (VIP, Seated or Standing).' });
  }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY) {
    return res.status(400).json({ success: false, message: `You can book between 1 and ${MAX_QTY} tickets.` });
  }
  if (!mongoose.Types.ObjectId.isValid(tourId)) {
    return res.status(400).json({ success: false, message: 'Invalid tour ID.' });
  }

  const session = await mongoose.startSession();

  try {
    let newTickets = [];
    let totalPaid = 0;
    let unitPrice = 0;

    await session.withTransaction(async () => {
      newTickets = [];

      const tour = await Tour.findById(tourId).session(session);
      if (!tour) throw new Error('TOUR_NOT_FOUND');
      if (tour.status === 'Completed')
  throw new Error('TOUR_COMPLETED');

      const concert = tour.concerts.find(
        (c) => c.concertId?.toString() === concertId || c._id?.toString() === concertId
      );
      if (!concert) throw new Error('CONCERT_NOT_FOUND');
      if (concert.status === 'Cancelled') throw new Error('CONCERT_CANCELLED');
      if (concert.availableTickets < quantity) throw new Error('NOT_ENOUGH_TICKETS');

      // Price for this section
      unitPrice = Math.round(concert.ticketPrice * SECTION_MULTIPLIER[seatCategory]);
      totalPaid = unitPrice * quantity;

      // Shared pool: decrement by quantity
      concert.availableTickets -= quantity;
      if (concert.availableTickets === 0) concert.status = 'Sold Out';
      await tour.save({ session });

      // One receipt per ticket
      const docs = Array.from({ length: quantity }, () => ({
        user: userId,
        tour: tourId,
        concertId: concert.concertId,
        seatCategory,
        purchaseDate: new Date(),
        status: 'Confirmed',
        totalPaid: unitPrice
      }));
            newTickets = await Ticket.create(docs, { session, ordered: true });
    });

    res.status(201).json({
      success: true,
      message: `Booked ${quantity} ${seatCategory} ticket${quantity > 1 ? 's' : ''}!`,
      data: { tickets: newTickets, quantity, unitPrice, totalPaid }
    });
  } catch (error) {
    console.error('Booking transaction error:', error.message);

    const errorMap = {
      TOUR_NOT_FOUND:     { status: 404, message: 'Tour not found.' },
      TOUR_COMPLETED:   { status: 410, message: 'This tour has been completed.' },
      CONCERT_NOT_FOUND:  { status: 404, message: 'Concert not found within this tour.' },
      CONCERT_CANCELLED:  { status: 410, message: 'This concert has been cancelled.' },
      NOT_ENOUGH_TICKETS: { status: 409, message: 'Not enough tickets left for this concert.' }
    };
    const mapped = errorMap[error.message];
    if (mapped) return res.status(mapped.status).json({ success: false, message: mapped.message });

    res.status(500).json({ success: false, message: 'Booking failed. Please try again.' });
  } finally {
    session.endSession();
  }
});

// ─────────────────────────────────────────────
// POST /api/tours  (admin create — kept from your original code)
// ─────────────────────────────────────────────
router.post('/', async (req, res) => {
  try {
    let { title, year, artist, status, concerts } = req.body;

    if (typeof artist === 'string') {
      const match = artist.match(/^ObjectId\(['"]?([a-fA-F0-9]{24})['"]?\)$/);
      if (match) artist = match[1];
    }

    if (!title || !artist) {
      return res.status(400).json({ success: false, message: 'title and artist are required.' });
    }
    if (!mongoose.Types.ObjectId.isValid(artist)) {
      return res.status(400).json({ success: false, message: 'Invalid artist ObjectId format.' });
    }

    const artistExists = await Artist.findById(artist);
    if (!artistExists) {
      return res.status(404).json({ success: false, message: 'Artist not found.' });
    }

    const tour = await Tour.create({
      title: title.trim(),
      year: year ? Number(year) : new Date().getFullYear(),
      artist,
      status: status || 'Upcoming',
      concerts: Array.isArray(concerts) ? concerts : []
    });

    const populated = await Tour.findById(tour._id)
      .populate('artist', 'name type agency members description')
      .populate('concerts.venue', 'name city country capacity location');

    return res.status(201).json({ success: true, message: 'Tour created successfully!', data: populated });
  } catch (error) {
    console.error('POST /api/tours error:', error);
    if (error.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: error.message });
    }
    return res.status(500).json({ success: false, message: 'Server error creating tour.' });
  }
});

module.exports = router;