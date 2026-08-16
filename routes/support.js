const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { body, validationResult } = require('express-validator');
const { store } = require('../data/store');

const router = express.Router();

// POST /api/support/ticket
router.post('/ticket', [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('subject').optional().trim(),
  body('message').optional().trim()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { name, email, subject, message } = req.body;

  const ticketId = 'TKT-' + uuidv4().slice(0, 8).toUpperCase();

  const ticket = {
    id: ticketId,
    name,
    email,
    subject: subject || 'Support Request',
    message: message || '',
    status: 'open',
    createdAt: new Date().toISOString(),
    responses: []
  };

  store.tickets.push(ticket);

  res.status(201).json({ ticketId, ticket });
});

// GET /api/support/ticket/:id
router.get('/ticket/:id', (req, res) => {
  const ticket = store.tickets.find(t => t.id === req.params.id);
  if (!ticket) {
    return res.status(404).json({ error: 'Ticket not found' });
  }

  res.json({ ticket });
});

module.exports = router;
