const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const { body, validationResult } = require('express-validator');
const { findUserById, findUserByEmail, createUser, addAuditLog, store } = require('../data/store');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'fedex-clone-secret-key';

// Create ethereal test account for sending emails
let transporter;
(async () => {
  try {
    const testAccount = await nodemailer.createTestAccount();
    transporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass
      }
    });
    console.log('Email ready — preview URLs will appear in console');
  } catch (err) {
    console.log('Email not configured (ethereal unavailable) — reset links will be logged only');
  }
})();

function generateToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: '24h' }
  );
}

// POST /api/auth/register
router.post('/register', [
  body('firstName').trim().notEmpty().withMessage('First name is required'),
  body('lastName').trim().notEmpty().withMessage('Last name is required'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('phone').optional().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { firstName, lastName, email, password, phone } = req.body;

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
      status: 'pending'
    });

    const token = generateToken(user);
    addAuditLog('user_registered', user.id, { email });

    const { password: _, ...userWithoutPassword } = user;
    res.status(201).json({ user: userWithoutPassword, token });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// POST /api/auth/login
router.post('/login', [
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('password').notEmpty().withMessage('Password is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;

    const user = findUserByEmail(email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      addAuditLog('login_failed', user.id, { email, reason: 'wrong_password' });
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    if (user.status === 'pending' && user.role !== 'admin') {
      return res.status(403).json({ error: 'Your account is pending approval. Please wait for an administrator to approve your registration.' });
    }

    if (user.status === 'rejected') {
      return res.status(403).json({ error: 'Your account has been rejected. Please contact support.' });
    }

    if (user.status !== 'active' && user.role !== 'admin') {
      return res.status(403).json({ error: 'Account is disabled' });
    }

    const token = generateToken(user);
    addAuditLog('login_success', user.id, { email });

    const { password: _, ...userWithoutPassword } = user;
    res.json({ user: userWithoutPassword, token });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
});

// GET /api/auth/me
router.get('/me', authenticate, (req, res) => {
  const user = findUserById(req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  const { password: _, ...userWithoutPassword } = user;
  res.json({ user: userWithoutPassword });
});

// POST /api/auth/logout
router.post('/logout', authenticate, (req, res) => {
  addAuditLog('logout', req.user.id, { email: req.user.email });
  res.json({ message: 'Logged out successfully' });
});

// POST /api/auth/forgot-password
router.post('/forgot-password', [
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email } = req.body;
    const user = findUserByEmail(email);

    if (!user) {
      return res.json({ message: 'If an account exists with that email, a reset link has been sent' });
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetExpiry = Date.now() + 60 * 60 * 1000;

    store.passwordResets = store.passwordResets || [];
    store.passwordResets.push({
      userId: user.id,
      token: resetToken,
      expiresAt: resetExpiry
    });

    if (transporter) {
      const resetUrl = `http://localhost:${process.env.PORT || 5000}/reset-password?token=${resetToken}`;

      const info = await transporter.sendMail({
        from: '"FedEx Clone" <noreply@fedex-clone.com>',
        to: email,
        subject: 'Password Reset Request',
        html: `
          <h2>Password Reset</h2>
          <p>Hello ${user.firstName},</p>
          <p>You requested a password reset. Click the link below to reset your password:</p>
          <a href="${resetUrl}">${resetUrl}</a>
          <p>This link expires in 1 hour.</p>
          <p>If you didn't request this, please ignore this email.</p>
        `
      });

      console.log('Reset email sent:', nodemailer.getTestMessageUrl(info));
    } else {
      console.log(`Password reset for ${email}: token=${resetToken}`);
    }

    addAuditLog('password_reset_requested', user.id, { email });

    res.json({ message: 'If an account exists with that email, a reset link has been sent' });
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ error: 'Failed to process request' });
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', [
  body('token').notEmpty().withMessage('Reset token is required'),
  body('newPassword').isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { token, newPassword } = req.body;

    const resets = store.passwordResets || [];
    const resetEntry = resets.find(
      r => r.token === token && r.expiresAt > Date.now()
    );

    if (!resetEntry) {
      return res.status(400).json({ error: 'Invalid or expired reset token' });
    }

    const user = findUserById(resetEntry.userId);
    if (!user) {
      return res.status(400).json({ error: 'User not found' });
    }

    user.password = await bcrypt.hash(newPassword, 10);

    store.passwordResets = resets.filter(r => r.token !== token);

    addAuditLog('password_reset_completed', user.id, { email: user.email });

    res.json({ message: 'Password reset successful' });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ error: 'Failed to reset password' });
  }
});

module.exports = router;
