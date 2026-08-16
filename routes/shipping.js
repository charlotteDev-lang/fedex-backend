const express = require('express');
const { body, validationResult } = require('express-validator');
const { createShipment, generateTrackingNumber } = require('../data/store');

const router = express.Router();

// POST /api/shipping/rates
router.post('/rates', [
  body('fromZip').trim().notEmpty().withMessage('fromZip is required'),
  body('toZip').trim().notEmpty().withMessage('toZip is required'),
  body('weight').optional().isNumeric().withMessage('Weight must be a number')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { fromZip, toZip, weight, service } = req.body;

  const weightNum = parseFloat(weight) || 1;
  const baseDistance = Math.abs(parseInt(fromZip) - parseInt(toZip)) || 500;

  const rates = [
    {
      service: 'FedEx Ground',
      price: (5.99 + (baseDistance * 0.003) + (weightNum * 0.50)).toFixed(2),
      deliveryDays: '5-7 business days'
    },
    {
      service: 'FedEx Express Saver',
      price: (12.99 + (baseDistance * 0.005) + (weightNum * 0.75)).toFixed(2),
      deliveryDays: '3 business days'
    },
    {
      service: 'FedEx 2Day',
      price: (18.99 + (baseDistance * 0.007) + (weightNum * 1.00)).toFixed(2),
      deliveryDays: '2 business days'
    },
    {
      service: 'FedEx Standard Overnight',
      price: (29.99 + (baseDistance * 0.010) + (weightNum * 1.50)).toFixed(2),
      deliveryDays: 'Next business day by 3:00 PM'
    },
    {
      service: 'FedEx Priority Overnight',
      price: (39.99 + (baseDistance * 0.012) + (weightNum * 2.00)).toFixed(2),
      deliveryDays: 'Next business day by 10:30 AM'
    },
    {
      service: 'FedEx First Overnight',
      price: (59.99 + (baseDistance * 0.015) + (weightNum * 2.50)).toFixed(2),
      deliveryDays: 'Next business day by 8:00 AM'
    }
  ];

  const flatRates = [
    { service: 'FedEx One Rate - Small Envelope', price: '9.50', deliveryDays: '1-3 business days' },
    { service: 'FedEx One Rate - Medium Box', price: '12.35', deliveryDays: '1-3 business days' },
    { service: 'FedEx One Rate - Large Box', price: '16.80', deliveryDays: '1-3 business days' },
    { service: 'FedEx One Rate - Extra Large Box', price: '24.55', deliveryDays: '1-3 business days' }
  ];

  res.json({ rates: [...rates, ...flatRates] });
});

// POST /api/shipping/create
router.post('/create', [
  body('from').isObject().withMessage('from address is required'),
  body('from.city').trim().notEmpty().withMessage('from.city is required'),
  body('from.state').trim().notEmpty().withMessage('from.state is required'),
  body('from.zip').trim().notEmpty().withMessage('from.zip is required'),
  body('to').isObject().withMessage('to address is required'),
  body('to.city').trim().notEmpty().withMessage('to.city is required'),
  body('to.state').trim().notEmpty().withMessage('to.state is required'),
  body('to.zip').trim().notEmpty().withMessage('to.zip is required'),
  body('weight').optional().isNumeric().withMessage('Weight must be a number')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { from, to, weight, service } = req.body;

  const trackingNumber = generateTrackingNumber();
  const now = new Date();
  const estimatedDelivery = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

  const shipment = createShipment({
    trackingNumber,
    status: 'Label Created',
    service: service || 'FedEx Express',
    weight: weight ? `${weight} lbs` : '1 lb',
    from: { ...from, email: from.email || '' },
    to: { ...to, email: to.email || '' },
    estimatedDelivery: estimatedDelivery.toLocaleDateString('en-US', {
      weekday: 'short', month: 'numeric', day: 'numeric', year: '2-digit'
    }),
    history: [
      {
        timestamp: now.toISOString(),
        status: 'Label Created',
        location: `${from.city}, ${from.state}`,
        detail: 'Shipping label created — FedEx has not received the package yet'
      }
    ]
  });

  res.status(201).json({
    shipment: {
      trackingNumber: shipment.trackingNumber,
      status: shipment.status,
      service: shipment.service,
      estimatedDelivery: shipment.estimatedDelivery
    },
    trackingNumber: shipment.trackingNumber
  });
});

module.exports = router;
