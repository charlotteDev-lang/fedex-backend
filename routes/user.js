const express = require('express');
const { authenticate } = require('../middleware/auth');
const {
  findUserById,
  updateUser,
  findShipmentsByUserId,
  findPaymentsByUserId,
  findNotificationsByUserId
} = require('../data/store');

const router = express.Router();

// All user routes require authentication
router.use(authenticate);

// GET /api/user/profile — get current user profile
router.get('/profile', (req, res) => {
  const user = findUserById(req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }
  const { password, ...userWithoutPassword } = user;
  res.json({ user: userWithoutPassword });
});

// PUT /api/user/profile — update profile
router.put('/profile', (req, res) => {
  const { firstName, lastName, phone, address } = req.body;
  const user = updateUser(req.user.id, { firstName, lastName, phone, address });
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }
  const { password, ...userWithoutPassword } = user;
  res.json({ user: userWithoutPassword });
});

// GET /api/user/shipments — get user's shipments
router.get('/shipments', (req, res) => {
  const { status, sort } = req.query;
  let shipments = findShipmentsByUserId(req.user.id);

  // Filter by status if provided
  if (status && status !== 'all') {
    shipments = shipments.filter(s => s.status.toLowerCase() === status.toLowerCase());
  }

  // Sort by date
  if (sort === 'oldest') {
    shipments.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  } else {
    shipments.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  res.json({ shipments, total: shipments.length });
});

// GET /api/user/shipments/:trackingNumber — get specific shipment
router.get('/shipments/:trackingNumber', (req, res) => {
  const shipment = require('../data/store').findShipment(req.params.trackingNumber);
  if (!shipment) {
    return res.status(404).json({ error: 'Shipment not found' });
  }
  // Ensure user owns this shipment or is admin
  if (shipment.userId !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied' });
  }
  res.json({ shipment });
});

// GET /api/user/shipments-stats — get shipment summary counts
router.get('/shipments-stats', (req, res) => {
  const shipments = findShipmentsByUserId(req.user.id);
  const stats = {
    total: shipments.length,
    pending: shipments.filter(s => s.status === 'Label Created' || s.status === 'Pending').length,
    inTransit: shipments.filter(s => s.status === 'In Transit' || s.status === 'Out for Delivery').length,
    delivered: shipments.filter(s => s.status === 'Delivered').length,
    returned: shipments.filter(s => s.status === 'Returned').length
  };
  res.json({ stats });
});

// GET /api/user/payments — get payment history
router.get('/payments', (req, res) => {
  const payments = findPaymentsByUserId(req.user.id);
  payments.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json({ payments, total: payments.length });
});

// GET /api/user/payments-stats — get payment summary
router.get('/payments-stats', (req, res) => {
  const payments = findPaymentsByUserId(req.user.id);
  const completed = payments.filter(p => p.status === 'completed');
  const stats = {
    totalSpent: completed.reduce((sum, p) => sum + p.amount, 0).toFixed(2),
    totalTransactions: payments.length,
    completed: completed.length,
    refunded: payments.filter(p => p.status === 'refunded').length,
    pending: payments.filter(p => p.status === 'pending').length
  };
  res.json({ stats });
});

// GET /api/user/notifications — get user notifications
router.get('/notifications', (req, res) => {
  const notifications = findNotificationsByUserId(req.user.id);
  notifications.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const unread = notifications.filter(n => !n.read).length;
  res.json({ notifications, unread });
});

// PUT /api/user/notifications/:id/read — mark notification as read
router.put('/notifications/:id/read', (req, res) => {
  const { store } = require('../data/store');
  const notification = store.notifications.find(
    n => n.id === req.params.id && n.userId === req.user.id
  );
  if (!notification) {
    return res.status(404).json({ error: 'Notification not found' });
  }
  notification.read = true;
  res.json({ notification });
});

// PUT /api/user/notifications/read-all — mark all as read
router.put('/notifications/read-all', (req, res) => {
  const { store } = require('../data/store');
  store.notifications
    .filter(n => n.userId === req.user.id && !n.read)
    .forEach(n => { n.read = true; });
  res.json({ message: 'All notifications marked as read' });
});

// GET /api/user/receipt/:trackingNumber — get receipt for shipment
router.get('/receipt/:trackingNumber', (req, res) => {
  const shipment = require('../data/store').findShipment(req.params.trackingNumber);
  if (!shipment) {
    return res.status(404).json({ error: 'Shipment not found' });
  }
  if (shipment.userId !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied' });
  }

  const { store } = require('../data/store');
  const payment = store.payments.find(p => p.trackingNumber === req.params.trackingNumber);

  const receipt = {
    receiptNumber: `REC-${shipment.trackingNumber.slice(-8)}`,
    trackingNumber: shipment.trackingNumber,
    service: shipment.service,
    weight: shipment.weight,
    from: shipment.from,
    to: shipment.to,
    date: shipment.createdAt,
    status: shipment.status,
    payment: payment ? {
      amount: payment.amount,
      method: payment.method,
      status: payment.status,
      date: payment.createdAt
    } : null,
    estimatedDelivery: shipment.estimatedDelivery,
    actualDelivery: shipment.actualDelivery
  };

  res.json({ receipt });
});

// PUT /api/user/preferences — update user preferences
router.put('/preferences', (req, res) => {
  const { darkMode, notifications } = req.body;
  const user = findUserById(req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  if (!user.preferences) {
    user.preferences = { notifications: true, darkMode: false };
  }

  if (darkMode !== undefined) user.preferences.darkMode = darkMode;
  if (notifications !== undefined) user.preferences.notifications = notifications;

  res.json({ preferences: user.preferences });
});

// GET /api/user/preferences — get user preferences
router.get('/preferences', (req, res) => {
  const user = findUserById(req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  res.json({ preferences: user.preferences || { notifications: true, darkMode: false } });
});

module.exports = router;