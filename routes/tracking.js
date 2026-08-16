const express = require('express');
const { store, findShipment, findShipmentsByEmail } = require('../data/store');

const router = express.Router();

// GET /api/tracking/:trackingNumber
router.get('/:trackingNumber', (req, res) => {
  const { trackingNumber } = req.params;
  const shipment = findShipment(trackingNumber);

  if (!shipment) {
    return res.status(404).json({ error: 'Tracking number not found' });
  }

  const history = shipment.history.map(h => ({
    timestamp: h.timestamp,
    status: h.status,
    location: h.location,
    detail: h.detail,
    date: new Date(h.timestamp).toLocaleDateString('en-US', {
      weekday: 'long', month: 'numeric', day: 'numeric', year: '2-digit'
    }),
    time: new Date(h.timestamp).toLocaleTimeString('en-US', {
      hour: 'numeric', minute: '2-digit', hour12: true
    })
  }));

  res.json({
    trackingNumber: shipment.trackingNumber,
    status: shipment.status,
    service: shipment.service,
    weight: shipment.weight,
    from: shipment.from,
    to: shipment.to,
    estimatedDelivery: shipment.estimatedDelivery,
    history,
    packageImage: shipment.packageImage,
    proofOfDelivery: shipment.proofOfDelivery
  });
});

// POST /api/tracking/multi
router.post('/multi', (req, res) => {
  const { trackingNumbers } = req.body;

  if (!trackingNumbers || !Array.isArray(trackingNumbers)) {
    return res.status(400).json({ error: 'trackingNumbers array is required' });
  }

  const results = trackingNumbers.map(num => {
    const shipment = findShipment(num);
    if (!shipment) {
      return { trackingNumber: num, error: 'Not found' };
    }
    return {
      trackingNumber: shipment.trackingNumber,
      status: shipment.status,
      service: shipment.service,
      estimatedDelivery: shipment.estimatedDelivery
    };
  });

  res.json({ results });
});

// POST /api/tracking/by-reference
router.post('/by-reference', (req, res) => {
  const { referenceNumber, fromZip, toZip } = req.body;

  let results = store.shipments.filter(s => {
    let match = true;
    if (fromZip && s.from.zip !== fromZip) match = false;
    if (toZip && s.to.zip !== toZip) match = false;
    return match;
  });

  if (referenceNumber) {
    const exactMatch = findShipment(referenceNumber);
    if (exactMatch) {
      results = [exactMatch];
    }
  }

  if (results.length === 0) {
    return res.status(404).json({ error: 'No shipments found matching reference' });
  }

  res.json({
    results: results.map(s => ({
      trackingNumber: s.trackingNumber,
      status: s.status,
      service: s.service
    }))
  });
});

// POST /api/tracking/by-email
router.post('/by-email', (req, res) => {
  const { email } = req.body;

  if (!email) {
    return res.status(400).json({ error: 'Email is required' });
  }

  const shipments = findShipmentsByEmail(email);

  if (shipments.length === 0) {
    return res.status(404).json({ error: 'No shipments found for this email' });
  }

  res.json({
    results: shipments.map(s => ({
      trackingNumber: s.trackingNumber,
      status: s.status,
      service: s.service,
      estimatedDelivery: s.estimatedDelivery,
      from: `${s.from.city}, ${s.from.state}`,
      to: `${s.to.city}, ${s.to.state}`
    }))
  });
});

module.exports = router;
