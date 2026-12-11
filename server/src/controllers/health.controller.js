import mongoose from 'mongoose';

// Healthy only while the database connection is up, so orchestrators
// stop routing to an instance that cannot serve the catalog.
export function getHealth(req, res) {
  const up = mongoose.connection.readyState === 1;
  res.status(up ? 200 : 503).json({ status: up ? 'ok' : 'unavailable', database: up ? 'up' : 'down' });
}
