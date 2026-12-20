const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const User = require('./models/User');
const Artist = require('./models/Artist');
const Tour = require('./models/Tour');
const Venue = require('./models/Venue');

const seedDatabase = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to DB for seeding...');

    await User.deleteMany({});
    await Artist.deleteMany({});
    await Tour.deleteMany({});
    await Venue.deleteMany({});
    console.log('Cleared old data.');

    const hash = await bcrypt.hash('echo123', 10);

    // Admin account (role "manager") — can open Manager Insights and Control Panel
    const adminUser = await User.create({
      username: 'manager_admin',
      email: 'admin@echo.com',
      password: hash,
      role: 'manager'
    });

    // Sample fan account — log in with fan@gmail.com / echo123
    await User.create({
      username: 'kpop_fan99',
      email: 'fan@gmail.com',
      password: hash,
      role: 'customer'
    });

    const aespa = await Artist.create({
      name: 'AESPA',
      type: 'group',
      agency: 'SM Entertainment',
      members: ['Karina', 'Giselle', 'Winter', 'Ningning'],
      debutYear: 2020,
      description: 'Metaverse K-pop girl group.'
    });

    const iu = await Artist.create({
      name: 'IU',
      type: 'soloist',
      agency: 'EDAM Entertainment',
      members: [],
      debutYear: 2008,
      description: "The Nation's Sweetheart."
    });

    const tokyoDome = await Venue.create({
      name: 'Tokyo Dome',
      city: 'Tokyo',
      country: 'Japan',
      capacity: 55000,
      location: { type: 'Point', coordinates: [139.7519, 35.7056] }
    });

    const stadium = await Venue.create({
      name: 'Los Angeles Memorial Coliseum',
      city: 'Los Angeles',
      country: 'USA',
      capacity: 77500,
      location: { type: 'Point', coordinates: [-118.2878, 34.0141] }
    });

    await Tour.create({
      title: 'SYNK: PARALLEL LINE',
      artist: aespa._id,
      year: 2026,
      status: 'Upcoming',
      concerts: [
        {
          venue: tokyoDome._id,
          date: new Date('2026-08-15T19:00:00Z'),
          availableTickets: 55000,
          ticketPrice: 150,
          status: 'Scheduled',
          setlist: ['Drama', 'Supernova', 'Black Mamba', 'Spicy'],
          assignedStaff: [adminUser._id]
        },
        {
          venue: stadium._id,
          date: new Date('2026-09-02T20:00:00Z'),
          availableTickets: 77500,
          ticketPrice: 180,
          status: 'Scheduled',
          setlist: ['Drama', 'Supernova', 'Next Level'],
          assignedStaff: [adminUser._id]
        }
      ]
    });

    console.log('Database seeded. Admin: admin@echo.com / echo123');
    process.exit();
  } catch (error) {
    console.error('Seeding failed:', error);
    process.exit(1);
  }
};

seedDatabase();