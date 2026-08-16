const express = require('express');
const bcrypt = require('bcryptjs');
const { store, findShipment, findUserById, findUserByEmail, createUser, addAuditLog, updateShipment, updateUser, deleteUserShipments } = require('../data/store');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, requireAdmin);

// ============ STATS ============

router.get('/stats', (req, res) => {
  const now = new Date();
  const last24h = new Date(now - 24 * 60 * 60 * 1000);

  res.json({
    totalUsers: store.users.length,
    totalShipments: store.shipments.length,
    totalTickets: store.tickets.length,
    totalPayments: store.payments.length,
    totalRevenue: store.payments
      .filter(p => p.status === 'completed')
      .reduce((sum, p) => sum + p.amount, 0).toFixed(2),
    totalAuditLogs: store.auditLogs.length,
    activeSessions: store.sessions.filter(s => s.status === 'active').length,
    recentLogins: store.loginAttempts.filter(a => new Date(a.timestamp) > last24h).length,
    shipmentsByStatus: store.shipments.reduce((acc, s) => {
      acc[s.status] = (acc[s.status] || 0) + 1;
      return acc;
    }, {}),
    ticketsByStatus: store.tickets.reduce((acc, t) => {
      acc[t.status] = (acc[t.status] || 0) + 1;
      return acc;
    }, {}),
    usersByRole: store.users.reduce((acc, u) => {
      acc[u.role] = (acc[u.role] || 0) + 1;
      return acc;
    }, {})
  });
});

// ============ USERS ============

router.get('/users', (req, res) => {
  const users = store.users.map(({ password, ...user }) => user);
  res.json({ users });
});

router.get('/users/pending', (req, res) => {
  const pendingUsers = store.users
    .filter(u => u.status === 'pending')
    .map(({ password, ...user }) => user);
  res.json({ users: pendingUsers });
});

router.post('/users', async (req, res) => {
  try {
    const { firstName, lastName, email, password, phone, role, status } = req.body;

    if (!firstName || !lastName || !email || !password) {
      return res.status(400).json({ error: 'First name, last name, email, and password are required' });
    }

    if (findUserByEmail(email)) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = createUser({
      firstName,
      lastName,
      email,
      password: hashedPassword,
      phone: phone || '',
      role: role || 'user',
      status: status || 'active'
    });

    addAuditLog('user_created_by_admin', req.user.id, { newUserId: user.id, email });

    const { password: _, ...userWithoutPassword } = user;
    res.status(201).json({ user: userWithoutPassword });
  } catch (err) {
    console.error('Create user error:', err);
    res.status(500).json({ error: 'Failed to create user' });
  }
});

router.get('/users/:id', (req, res) => {
  const user = findUserById(req.params.id);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }
  const { password, ...userWithoutPassword } = user;
  res.json({ user: userWithoutPassword });
});

router.put('/users/:id', (req, res) => {
  const user = findUserById(req.params.id);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  const { firstName, lastName, email, phone, role, status, address } = req.body;
  if (firstName) user.firstName = firstName;
  if (lastName) user.lastName = lastName;
  if (email) user.email = email;
  if (phone) user.phone = phone;
  if (role) user.role = role;
  if (status) user.status = status;
  if (address) user.address = address;

  addAuditLog('user_updated', req.user.id, { targetUserId: user.id, changes: req.body });

  const { password, ...userWithoutPassword } = user;
  res.json({ user: userWithoutPassword });
});

router.put('/users/:id/approve', (req, res) => {
  const user = findUserById(req.params.id);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  user.status = 'active';
  addAuditLog('user_approved', req.user.id, { targetUserId: user.id, email: user.email });

  const { password, ...userWithoutPassword } = user;
  res.json({ user: userWithoutPassword, message: 'User approved successfully' });
});

router.put('/users/:id/reject', (req, res) => {
  const user = findUserById(req.params.id);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  user.status = 'rejected';
  addAuditLog('user_rejected', req.user.id, { targetUserId: user.id, email: user.email });

  const { password, ...userWithoutPassword } = user;
  res.json({ user: userWithoutPassword, message: 'User rejected' });
});

router.delete('/users/:id', (req, res) => {
  const index = store.users.findIndex(u => u.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ error: 'User not found' });
  }

  const deleted = store.users.splice(index, 1)[0];
  deleteUserShipments(deleted.id);
  addAuditLog('user_deleted', req.user.id, { deletedUserId: deleted.id, email: deleted.email });

  res.json({ message: 'User deleted' });
});

// ============ SHIPMENTS ============

router.get('/shipments', (req, res) => {
  const { status, userId, sort } = req.query;
  let shipments = [...store.shipments];

  if (status && status !== 'all') {
    shipments = shipments.filter(s => s.status === status);
  }
  if (userId) {
    shipments = shipments.filter(s => s.userId === userId);
  }

  shipments.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  res.json({ shipments, total: shipments.length });
});

router.get('/shipments/:trackingNumber', (req, res) => {
  const shipment = findShipment(req.params.trackingNumber);
  if (!shipment) {
    return res.status(404).json({ error: 'Shipment not found' });
  }
  res.json({ shipment });
});

router.post('/shipments', (req, res) => {
  const { trackingNumber, status, service, weight, from, to, userId, userEmail, signatureRequired, specialInstructions, packageImage, proofOfDelivery } = req.body;

  const shipment = require('../data/store').createShipment({
    trackingNumber,
    userId: userId || null,
    userEmail: userEmail || '',
    status: status || 'Label Created',
    service: service || 'FedEx Express',
    weight: weight || '1 lb',
    from: from || {},
    to: to || {},
    signatureRequired: signatureRequired || false,
    specialInstructions: specialInstructions || '',
    packageImage: packageImage || null,
    proofOfDelivery: proofOfDelivery || null,
    history: [{
      timestamp: new Date().toISOString(),
      status: status || 'Label Created',
      location: from ? `${from.city}, ${from.state}` : 'Unknown',
      detail: 'Shipment created by admin'
    }]
  });

  addAuditLog('shipment_created', req.user.id, { trackingNumber: shipment.trackingNumber });

  res.status(201).json({ shipment });
});

router.put('/shipments/:trackingNumber', (req, res) => {
  const shipment = findShipment(req.params.trackingNumber);
  if (!shipment) {
    return res.status(404).json({ error: 'Shipment not found' });
  }

  const { status, service, weight, from, to, estimatedDelivery, signatureRequired, specialInstructions } = req.body;
  if (status) shipment.status = status;
  if (service) shipment.service = service;
  if (weight) shipment.weight = weight;
  if (from) shipment.from = from;
  if (to) shipment.to = to;
  if (estimatedDelivery) shipment.estimatedDelivery = estimatedDelivery;
  if (signatureRequired !== undefined) shipment.signatureRequired = signatureRequired;
  if (specialInstructions !== undefined) shipment.specialInstructions = specialInstructions;
  shipment.updatedAt = new Date().toISOString();

  addAuditLog('shipment_updated', req.user.id, { trackingNumber: shipment.trackingNumber, changes: req.body });

  res.json({ shipment });
});

// POST /api/admin/shipments/:trackingNumber/events (frontend uses POST not PUT)
router.post('/shipments/:trackingNumber/events', (req, res) => {
  const shipment = findShipment(req.params.trackingNumber);
  if (!shipment) {
    return res.status(404).json({ error: 'Shipment not found' });
  }

  const { status, location, detail, errorType } = req.body;

  const newEvent = {
    timestamp: new Date().toISOString(),
    status,
    location: location || '',
    detail: detail || '',
    isError: errorType ? true : false,
    errorType: errorType || undefined
  };

  shipment.history.push(newEvent);
  shipment.status = status;
  if (status === 'Delivered') {
    shipment.actualDelivery = new Date().toISOString();
  }
  shipment.updatedAt = new Date().toISOString();

  addAuditLog('tracking_event_added', req.user.id, {
    trackingNumber: shipment.trackingNumber, status, location
  });

  res.json({ shipment });
});

// Also keep PUT for backward compatibility
router.put('/shipments/:trackingNumber/events', (req, res) => {
  const shipment = findShipment(req.params.trackingNumber);
  if (!shipment) {
    return res.status(404).json({ error: 'Shipment not found' });
  }

  const { status, location, detail, errorType } = req.body;

  const newEvent = {
    timestamp: new Date().toISOString(),
    status,
    location: location || '',
    detail: detail || '',
    isError: errorType ? true : false,
    errorType: errorType || undefined
  };

  shipment.history.push(newEvent);
  shipment.status = status;
  if (status === 'Delivered') {
    shipment.actualDelivery = new Date().toISOString();
  }
  shipment.updatedAt = new Date().toISOString();

  addAuditLog('tracking_event_added', req.user.id, {
    trackingNumber: shipment.trackingNumber, status, location
  });

  res.json({ shipment });
});

// PUT /api/admin/shipments/:trackingNumber/image (frontend uses /image not /package-image)
router.put('/shipments/:trackingNumber/image', (req, res) => {
  const shipment = findShipment(req.params.trackingNumber);
  if (!shipment) {
    return res.status(404).json({ error: 'Shipment not found' });
  }
  shipment.packageImage = req.body.image;
  addAuditLog('package_image_uploaded', req.user.id, { trackingNumber: shipment.trackingNumber });
  res.json({ shipment });
});

// Also keep old route for backward compatibility
router.put('/shipments/:trackingNumber/package-image', (req, res) => {
  const shipment = findShipment(req.params.trackingNumber);
  if (!shipment) {
    return res.status(404).json({ error: 'Shipment not found' });
  }
  shipment.packageImage = req.body.image;
  addAuditLog('package_image_uploaded', req.user.id, { trackingNumber: shipment.trackingNumber });
  res.json({ shipment });
});

router.put('/shipments/:trackingNumber/proof-of-delivery', (req, res) => {
  const shipment = findShipment(req.params.trackingNumber);
  if (!shipment) {
    return res.status(404).json({ error: 'Shipment not found' });
  }
  shipment.proofOfDelivery = req.body.image;
  addAuditLog('proof_of_delivery_uploaded', req.user.id, { trackingNumber: shipment.trackingNumber });
  res.json({ shipment });
});

router.delete('/shipments/:trackingNumber', (req, res) => {
  const index = store.shipments.findIndex(s => s.trackingNumber === req.params.trackingNumber);
  if (index === -1) {
    return res.status(404).json({ error: 'Shipment not found' });
  }
  const deleted = store.shipments.splice(index, 1)[0];
  addAuditLog('shipment_deleted', req.user.id, { trackingNumber: deleted.trackingNumber });
  res.json({ message: 'Shipment deleted' });
});

// ============ TICKETS ============

router.get('/tickets', (req, res) => {
  res.json({ tickets: store.tickets });
});

router.put('/tickets/:id', (req, res) => {
  const ticket = store.tickets.find(t => t.id === req.params.id);
  if (!ticket) {
    return res.status(404).json({ error: 'Ticket not found' });
  }
  const { status, response } = req.body;
  if (status) ticket.status = status;
  if (response) {
    ticket.responses = ticket.responses || [];
    ticket.responses.push({
      message: response,
      respondedBy: req.user.id,
      timestamp: new Date().toISOString()
    });
  }
  addAuditLog('ticket_updated', req.user.id, { ticketId: ticket.id });
  res.json({ ticket });
});

// ============ PAYMENTS ============

router.get('/payments', (req, res) => {
  const { userId } = req.query;
  let payments = [...store.payments];
  if (userId) {
    payments = payments.filter(p => p.userId === userId);
  }
  payments.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json({ payments });
});

// ============ AUDIT LOGS ============

router.get('/audit-logs', (req, res) => {
  const logs = [...store.auditLogs].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  res.json({ logs });
});

// POST /api/admin/audit-logs/clear (frontend uses POST not DELETE)
router.post('/audit-logs/clear', (req, res) => {
  store.auditLogs = [];
  addAuditLog('audit_logs_cleared', req.user.id, {});
  res.json({ message: 'Audit logs cleared' });
});

// Also keep DELETE for backward compatibility
router.delete('/audit-logs/clear', (req, res) => {
  store.auditLogs = [];
  addAuditLog('audit_logs_cleared', req.user.id, {});
  res.json({ message: 'Audit logs cleared' });
});

// ============ SESSIONS & MONITORING ============

router.get('/sessions', (req, res) => {
  res.json({ sessions: store.sessions });
});

// POST /api/admin/sessions/:id/revoke (frontend expects this)
router.post('/sessions/:id/revoke', (req, res) => {
  const session = store.sessions.find(s => s.id === req.params.id);
  if (session) {
    session.status = 'revoked';
    addAuditLog('session_revoked', req.user.id, { sessionId: session.id });
  }
  res.json({ message: 'Session revoked' });
});

router.get('/login-attempts', (req, res) => {
  res.json({ attempts: store.loginAttempts });
});

router.get('/monitoring', (req, res) => {
  const inTransit = store.shipments.filter(s => s.status === 'In Transit').length;
  const outForDelivery = store.shipments.filter(s => s.status === 'Out for Delivery').length;
  const deliveredToday = store.shipments.filter(s => s.status === 'Delivered').length;
  const failedDeliveries = store.shipments.filter(s => s.status === 'Exception' || s.status === 'Failed').length;
  const pendingPickups = store.shipments.filter(s => s.status === 'Label Created' || s.status === 'Pending').length;
  const activeUsers = store.users.filter(u => u.status === 'active').length;
  const openTickets = store.tickets.filter(t => t.status === 'open').length;

  res.json({
    stats: {
      uptime: process.uptime(),
      memoryUsage: process.memoryUsage(),
      nodeVersion: process.version,
      environment: process.env.NODE_ENV || 'development',
      packagesInTransit: inTransit,
      outForDelivery: outForDelivery,
      deliveredToday: deliveredToday,
      failedDeliveries: failedDeliveries,
      pendingPickups: pendingPickups,
      activeUsers: activeUsers,
      avgDeliveryTime: '2.3 days',
      openTickets: openTickets,
      systemHealth: 95
    },
    alerts: []
  });
});

// ============ REPORTS ============

router.get('/reports/audit', (req, res) => {
  const logs = [...store.auditLogs].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  res.json({ report: 'audit', totalLogs: logs.length, logs: logs.slice(0, 100) });
});

router.get('/reports/shipments', (req, res) => {
  const byStatus = store.shipments.reduce((acc, s) => {
    acc[s.status] = (acc[s.status] || 0) + 1;
    return acc;
  }, {});
  const byService = store.shipments.reduce((acc, s) => {
    acc[s.service] = (acc[s.service] || 0) + 1;
    return acc;
  }, {});
  res.json({
    report: 'shipments',
    total: store.shipments.length,
    byStatus,
    byService,
    deliveredCount: store.shipments.filter(s => s.status === 'Delivered').length,
    inTransitCount: store.shipments.filter(s => s.status === 'In Transit').length
  });
});

router.get('/reports/users', (req, res) => {
  const byRole = store.users.reduce((acc, u) => {
    acc[u.role] = (acc[u.role] || 0) + 1;
    return acc;
  }, {});
  const byStatus = store.users.reduce((acc, u) => {
    acc[u.status] = (acc[u.status] || 0) + 1;
    return acc;
  }, {});
  res.json({ report: 'users', total: store.users.length, byRole, byStatus });
});

router.get('/reports/tickets', (req, res) => {
  const byStatus = store.tickets.reduce((acc, t) => {
    acc[t.status] = (acc[t.status] || 0) + 1;
    return acc;
  }, {});
  res.json({ report: 'tickets', total: store.tickets.length, byStatus });
});

router.get('/reports/revenue', (req, res) => {
  const completed = store.payments.filter(p => p.status === 'completed');
  const totalRevenue = completed.reduce((sum, p) => sum + p.amount, 0);
  const byMethod = completed.reduce((acc, p) => {
    acc[p.method] = (acc[p.method] || 0) + p.amount;
    return acc;
  }, {});
  res.json({
    report: 'revenue',
    totalRevenue: totalRevenue.toFixed(2),
    transactionCount: completed.length,
    byMethod,
    refunded: store.payments.filter(p => p.status === 'refunded').reduce((sum, p) => sum + p.amount, 0).toFixed(2)
  });
});

module.exports = router;
