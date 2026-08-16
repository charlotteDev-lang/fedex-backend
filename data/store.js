  const { v4: uuidv4 } = require('uuid');

  const store = {
    users: [],
    shipments: [],
    tickets: [],
    chatSessions: [],
    auditLogs: [],
    loginAttempts: [],
    sessions: [],
    passwordResets: [],
    payments: [],
    notifications: []
  };

  function findUserById(id) {
    return store.users.find(u => u.id === id);
  }

  function findUserByEmail(email) {
    return store.users.find(u => u.email === email);
  }

  function createUser(data) {
    const user = {
      id: uuidv4(),
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email,
      password: data.password,
      phone: data.phone || '',
    role: data.role || 'user',
    status: data.status || 'active',
      address: data.address || { street: '', city: '', state: '', zip: '' },
      preferences: { notifications: true, darkMode: false },
      createdAt: new Date().toISOString()
    };
    store.users.push(user);
    return user;
  }

  function updateUser(id, data) {
    const user = store.users.find(u => u.id === id);
    if (!user) return null;
    Object.assign(user, data);
    return user;
  }

  function findShipment(trackingNumber) {
    return store.shipments.find(s => s.trackingNumber === trackingNumber);
  }

  function findShipmentsByUserId(userId) {
    return store.shipments.filter(s => s.userId === userId);
  }

  function findShipmentsByEmail(email) {
    return store.shipments.filter(s =>
      s.to.email === email || s.from.email === email || s.userEmail === email
    );
  }

  function createShipment(data) {
    const shipment = {
      id: uuidv4(),
      trackingNumber: data.trackingNumber || generateTrackingNumber(),
      userId: data.userId || null,
      userEmail: data.userEmail || '',
      status: data.status || 'Label Created',
      service: data.service || 'FedEx Express',
      weight: data.weight || '1 lb',
      from: data.from || {},
      to: data.to || {},
      estimatedDelivery: data.estimatedDelivery || '',
      actualDelivery: null,
      history: data.history || [],
      packageImage: null,
      proofOfDelivery: null,
      signatureRequired: data.signatureRequired || false,
      insuranceAmount: data.insuranceAmount || null,
      specialInstructions: data.specialInstructions || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    store.shipments.push(shipment);
    return shipment;
  }

  function updateShipment(trackingNumber, data) {
    const shipment = store.shipments.find(s => s.trackingNumber === trackingNumber);
    if (!shipment) return null;
    Object.assign(shipment, data, { updatedAt: new Date().toISOString() });
    return shipment;
  }

  function deleteUserShipments(userId) {
    store.shipments = store.shipments.filter(s => s.userId !== userId);
  }

  function generateTrackingNumber() {
    let num = '';
    for (let i = 0; i < 15; i++) {
      num += Math.floor(Math.random() * 10);
    }
    return num;
  }

  function addAuditLog(action, userId, details) {
    store.auditLogs.push({
      id: uuidv4(),
      action,
      userId,
      details,
      timestamp: new Date().toISOString()
    });
  }

  function createPayment(data) {
    const payment = {
      id: uuidv4(),
      userId: data.userId,
      shipmentId: data.shipmentId || null,
      trackingNumber: data.trackingNumber || null,
      amount: data.amount,
      currency: data.currency || 'USD',
      method: data.method || 'credit_card',
      status: data.status || 'completed',
      description: data.description || '',
      createdAt: new Date().toISOString()
    };
    store.payments.push(payment);
    return payment;
  }

  function findPaymentsByUserId(userId) {
    return store.payments.filter(p => p.userId === userId);
  }

  function createNotification(data) {
    const notification = {
      id: uuidv4(),
      userId: data.userId,
      type: data.type || 'info',
      title: data.title,
      message: data.message,
      read: false,
      createdAt: new Date().toISOString()
    };
    store.notifications.push(notification);
    return notification;
  }

  function findNotificationsByUserId(userId) {
    return store.notifications.filter(n => n.userId === userId);
  }

  module.exports = {
    store,
    findUserById,
    findUserByEmail,
    createUser,
    updateUser,
    findShipment,
    findShipmentsByUserId,
    findShipmentsByEmail,
    createShipment,
    updateShipment,
    deleteUserShipments,
    generateTrackingNumber,
    addAuditLog,
    createPayment,
    findPaymentsByUserId,
    createNotification,
    findNotificationsByUserId
  };