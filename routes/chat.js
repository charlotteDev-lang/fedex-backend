const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { store } = require('../data/store');

const router = express.Router();

// POST /api/chat/session
router.post('/session', (req, res) => {
  const sessionId = 'chat_' + uuidv4().slice(0, 8);
  const session = {
    id: sessionId,
    status: 'active',
    messages: [
      {
        id: 'welcome',
        text: 'Hello! Welcome to FedEx Support. How can I help you today?',
        sender: 'support',
        timestamp: new Date().toISOString()
      }
    ],
    createdAt: new Date().toISOString()
  };

  store.chatSessions.push(session);

  res.json({
    sessionId: session.id,
    messages: session.messages
  });
});

// GET /api/chat/session/:sessionId
router.get('/session/:sessionId', (req, res) => {
  const session = store.chatSessions.find(s => s.id === req.params.sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  res.json({ session });
});

// POST /api/chat/session/:sessionId/message
// Frontend sends {text: "..."} not {message: "..."}
router.post('/session/:sessionId/message', (req, res) => {
  const session = store.chatSessions.find(s => s.id === req.params.sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  // Accept both "text" and "message" from frontend
  const messageText = req.body.text || req.body.message;

  const userMessage = {
    id: 'msg_' + uuidv4().slice(0, 8),
    text: messageText,
    sender: 'user',
    timestamp: new Date().toISOString()
  };

  session.messages.push(userMessage);

  let responseText = 'Thank you for your message. A support representative will assist you shortly.';
  const lowerMsg = (messageText || '').toLowerCase();

  if (lowerMsg.includes('track')) {
    responseText = 'To track your package, please go to the Tracking page and enter your tracking number. You can find it on your shipping receipt or confirmation email.';
  } else if (lowerMsg.includes('ship')) {
    responseText = 'To ship a package, visit our Shipping page. You can get rates, create labels, and schedule pickups all in one place.';
  } else if (lowerMsg.includes('rate') || lowerMsg.includes('price') || lowerMsg.includes('cost')) {
    responseText = 'You can get shipping rates on our Rate Calculator page. Enter your origin and destination ZIP codes to see available services and prices.';
  } else if (lowerMsg.includes('account') || lowerMsg.includes('login') || lowerMsg.includes('sign')) {
    responseText = 'You can create a free account or log in from the top-right corner of any page. An account lets you track packages, manage shipments, and access your shipping history.';
  } else if (lowerMsg.includes('help')) {
    responseText = 'I can help with tracking, shipping rates, account questions, and more. What would you like to know?';
  }

  const supportMessage = {
    id: 'msg_' + uuidv4().slice(0, 8),
    text: responseText,
    sender: 'support',
    timestamp: new Date().toISOString()
  };

  session.messages.push(supportMessage);

  res.json({ userMessage, supportMessage });
});

// POST /api/chat/session/:sessionId/ticket
router.post('/session/:sessionId/ticket', (req, res) => {
  const { name, email, subject } = req.body;
  const ticketId = 'TKT-' + uuidv4().slice(0, 8).toUpperCase();

  const ticket = {
    id: ticketId,
    sessionId: req.params.sessionId,
    name: name || 'Anonymous',
    email: email || '',
    subject: subject || 'Support Request',
    status: 'open',
    createdAt: new Date().toISOString(),
    responses: []
  };

  store.tickets.push(ticket);

  res.json({ ticketId });
});

// POST /api/chat/session/:sessionId/close (frontend expects this)
router.post('/session/:sessionId/close', (req, res) => {
  const session = store.chatSessions.find(s => s.id === req.params.sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  session.status = 'closed';
  session.closedAt = new Date().toISOString();

  res.json({ message: 'Session closed', session });
});

module.exports = router;
