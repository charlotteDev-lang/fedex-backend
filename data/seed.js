const bcrypt = require('bcryptjs');
const { store, createUser, createShipment, createPayment, createNotification } = require('./store');

function seedData() {
if (store.users.length > 0) return;

console.log('Seeding demo data...');

const hashedPassword = bcrypt.hashSync('test123', 10);
const adminPassword = bcrypt.hashSync('$$Stationary1', 10);

  const user1 = createUser({
    firstName: 'John',
    lastName: 'Doe',
    email: 'john@test.com',
    password: hashedPassword,
    phone: '555-0101',
    role: 'user',
    status: 'active',
    address: { street: '456 Receiver Blvd', city: 'Orlando', state: 'FL', zip: '32801' }
  });

  const user2 = createUser({
    firstName: 'Jane',
    lastName: 'Smith',
    email: 'jane@test.com',
    password: hashedPassword,
    phone: '555-0102',
    role: 'user',
    status: 'active',
    address: { street: '888 Residence Ave', city: 'New York', state: 'NY', zip: '10001' }
  });

  // Add a pending user for testing approval
  const pendingUser = createUser({
    firstName: 'Bob',
    lastName: 'Wilson',
    email: 'bob@test.com',
    password: hashedPassword,
    phone: '555-0103',
    role: 'user',
    status: 'pending',
    address: { street: '999 Pending St', city: 'Chicago', state: 'IL', zip: '60601' }
  });

  const admin = createUser({
    firstName: 'Admin',
    lastName: 'User',
    email: 'admin@outlook.com',
    password: adminPassword,
    phone: '555-0000',
    role: 'admin',
    status: 'active',
    address: { street: '100 FedEx Way', city: 'Memphis', state: 'TN', zip: '38118' }
  });

// Shipments for John
createShipment({
    trackingNumber: '7489234567890',
    userId: user1.id,
    userEmail: user1.email,
    status: 'Delivered',
    service: 'FedEx Express',
    weight: '3.2 lbs',
    from: { street: '123 Shipper Lane', city: 'Memphis', state: 'TN', zip: '38118', email: 'sender@demo.com' },
    to: { street: '456 Receiver Blvd', city: 'Orlando', state: 'FL', zip: '32801', email: 'john@test.com' },
    estimatedDelivery: 'Wed, 1/14/26',
    actualDelivery: '2026-01-14T13:15:00',
    signatureRequired: false,
    history: [
    { timestamp: '2026-01-14T13:15:00', status: 'Delivered', location: 'Orlando, FL', detail: 'Delivered — Left at front door.' },
    { timestamp: '2026-01-14T08:30:00', status: 'Out for Delivery', location: 'Orlando, FL', detail: 'On FedEx vehicle for delivery' },
    { timestamp: '2026-01-14T07:00:00', status: 'At local FedEx facility', location: 'Orlando, FL', detail: 'At destination FedEx facility' },
    { timestamp: '2026-01-13T18:00:00', status: 'In Transit', location: 'Atlanta, GA', detail: 'Departed FedEx location' },
    { timestamp: '2026-01-13T08:00:00', status: 'In Transit', location: 'Nashville, TN', detail: 'In transit to destination' },
    { timestamp: '2026-01-12T14:30:00', status: 'Picked Up', location: 'Memphis, TN', detail: 'Picked up by FedEx' },
    { timestamp: '2026-01-12T09:00:00', status: 'Label Created', location: 'Memphis, TN', detail: 'Shipping label created' }
    ]
});

createShipment({
    trackingNumber: '7489234567891',
    userId: user1.id,
    userEmail: user1.email,
    status: 'In Transit',
    service: 'FedEx 2Day',
    weight: '1.5 lbs',
    from: { street: '789 Warehouse Dr', city: 'Dallas', state: 'TX', zip: '75201', email: 'warehouse@demo.com' },
    to: { street: '321 Home St', city: 'Austin', state: 'TX', zip: '73301', email: 'john@test.com' },
    estimatedDelivery: 'Fri, 1/16/26',
    signatureRequired: true,
    history: [
    { timestamp: '2026-01-15T10:00:00', status: 'In Transit', location: 'San Antonio, TX', detail: 'In transit — Estimated arrival Jan 16' },
    { timestamp: '2026-01-14T16:00:00', status: 'Departed FedEx location', location: 'Dallas, TX', detail: 'Departed FedEx hub' },
    { timestamp: '2026-01-14T11:00:00', status: 'Picked Up', location: 'Dallas, TX', detail: 'Package picked up' },
    { timestamp: '2026-01-14T08:30:00', status: 'Label Created', location: 'Dallas, TX', detail: 'Label created' }
    ]
});

createShipment({
    trackingNumber: '7489234567894',
    userId: user1.id,
    userEmail: user1.email,
    status: 'Pending',
    service: 'FedEx Ground',
    weight: '5.0 lbs',
    from: { street: '555 Business Park', city: 'Chicago', state: 'IL', zip: '60601', email: 'business@demo.com' },
    to: { street: '456 Receiver Blvd', city: 'Orlando', state: 'FL', zip: '32801', email: 'john@test.com' },
    estimatedDelivery: 'Mon, 1/20/26',
    signatureRequired: false,
    specialInstructions: 'Leave at side door',
    history: [
    { timestamp: '2026-01-15T14:00:00', status: 'Label Created', location: 'Chicago, IL', detail: 'Label created — awaiting pickup' }
    ]
});

// Shipments for Jane
createShipment({
    trackingNumber: '7489234567892',
    userId: user2.id,
    userEmail: user2.email,
    status: 'Label Created',
    service: 'FedEx Ground',
    weight: '8.0 lbs',
    from: { street: '555 Business Park', city: 'Chicago', state: 'IL', zip: '60601', email: 'business@demo.com' },
    to: { street: '888 Residence Ave', city: 'New York', state: 'NY', zip: '10001', email: 'jane@test.com' },
    estimatedDelivery: 'Tue, 1/20/26',
    history: [
    { timestamp: '2026-01-15T14:00:00', status: 'Label Created', location: 'Chicago, IL', detail: 'Label created' }
    ]
});

createShipment({
    trackingNumber: '7489234567893',
    userId: user2.id,
    userEmail: user2.email,
    status: 'Out for Delivery',
    service: 'FedEx Express Saver',
    weight: '0.8 lbs',
    from: { street: '999 Sender Way', city: 'Los Angeles', state: 'CA', zip: '90001', email: 'la-office@demo.com' },
    to: { street: '111 Receiver Ct', city: 'San Francisco', state: 'CA', zip: '94102', email: 'jane@test.com' },
    estimatedDelivery: 'Thu, 1/15/26',
    history: [
    { timestamp: '2026-01-15T09:00:00', status: 'Out for Delivery', location: 'San Francisco, CA', detail: 'On vehicle for delivery today' },
    { timestamp: '2026-01-15T06:00:00', status: 'At local FedEx facility', location: 'San Francisco, CA', detail: 'At local facility' },
    { timestamp: '2026-01-14T22:00:00', status: 'In Transit', location: 'Oakland, CA', detail: 'Arrived at FedEx location' },
    { timestamp: '2026-01-14T08:00:00', status: 'In Transit', location: 'Los Angeles, CA', detail: 'Departed origin facility' },
    { timestamp: '2026-01-13T17:00:00', status: 'Picked Up', location: 'Los Angeles, CA', detail: 'Package collected' },
    { timestamp: '2026-01-13T10:00:00', status: 'Label Created', location: 'Los Angeles, CA', detail: 'Label printed' }
    ]
});

// Payments for John
createPayment({
    userId: user1.id,
    shipmentId: store.shipments[0]?.id,
    trackingNumber: '7489234567890',
    amount: 29.99,
    method: 'credit_card',
    status: 'completed',
    description: 'FedEx Express - Memphis, TN to Orlando, FL'
});

createPayment({
    userId: user1.id,
    shipmentId: store.shipments[1]?.id,
    trackingNumber: '7489234567891',
    amount: 18.99,
    method: 'credit_card',
    status: 'completed',
    description: 'FedEx 2Day - Dallas, TX to Austin, TX'
});

createPayment({
    userId: user1.id,
    trackingNumber: null,
    amount: 15.00,
    method: 'paypal',
    status: 'refunded',
    description: 'Refund - Cancelled shipment'
});

// Payments for Jane
createPayment({
    userId: user2.id,
    shipmentId: store.shipments[3]?.id,
    trackingNumber: '7489234567893',
    amount: 12.99,
    method: 'credit_card',
    status: 'completed',
    description: 'FedEx Express Saver - LA to SF'
});

// Notifications for John
createNotification({
    userId: user1.id,
    type: 'delivery',
    title: 'Package Delivered',
    message: 'Your package 7489234567890 has been delivered to Orlando, FL.'
});

createNotification({
    userId: user1.id,
    type: 'transit',
    title: 'Package In Transit',
    message: 'Your package 7489234567891 is in transit and will arrive by Jan 16.'
});

createNotification({
    userId: user1.id,
    type: 'info',
    title: 'Welcome to FedEx',
    message: 'Thank you for joining FedEx! Start shipping today.'
});

console.log(`Seeded ${store.users.length} users, ${store.shipments.length} shipments, ${store.payments.length} payments`);
}

module.exports = { seedData };
