const jwt = require('jsonwebtoken');

// Verifies the JWT sent in the "Authorization: Bearer <token>" header.
// On success, attaches { id, role, username } to req.user.
const requireAuth = (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ success: false, message: 'Please log in first.' });
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Session expired. Please log in again.' });
  }
};

// Only allows users whose role is "manager" (the admin).
const requireManager = (req, res, next) => {
  if (!req.user || req.user.role !== 'manager') {
    return res.status(403).json({ success: false, message: 'Admin access only.' });
  }
  next();
};

// Only fans (role "customer") can buy tickets
const requireFan = (req, res, next) => {
  if (!req.user || req.user.role !== 'customer') {
    return res.status(403).json({ success: false, message: 'Admin accounts cannot book tickets. Please use a fan account.' });
  }
  next();
};

module.exports = { requireAuth, requireManager, requireFan };