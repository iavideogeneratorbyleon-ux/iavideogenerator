const express = require('express');
const router = express.Router();
const bcryptjs = require('bcryptjs');
const nodemailer = require('nodemailer');
const { OAuth2Client } = require('google-auth-library');
const { randomBytes } = require('node:crypto');
const { getSession } = require('../middleware/session');
const User = require('../models/User');
const { CREDIT_CONFIG } = require('../config/globals');

router.get('/session', (req, res, next) => getSession().requireSession(req, res, next),
  (req, res) => res.json({ user: req.identity }));
router.post('/logout', (req, res) => getSession().logout(req, res));

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const INITIAL_FREE_TRIAL_CREDITS = CREDIT_CONFIG.byPlan.free_trial.initialCredits;

// Almacén temporal en memoria para códigos OTP pendientes (expiran en 10 minutos)
const pendingVerifications = new Map();

// Configuración opcional de Nodemailer (funciona si agregas SMTP_USER y SMTP_PASS en tu .env)
const transporter =
  process.env.SMTP_USER && process.env.SMTP_PASS
    ? nodemailer.createTransport({
        service: 'gmail', // Puedes cambiarlo a tu proveedor SMTP (Resend, SendGrid, Brevo, etc.)
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      })
    : null;

// =========================================================================
// NUEVO FLUJO DE REGISTRO CON VERIFICACIÓN OTP (2 PASOS)
// =========================================================================

// PASO A: Enviar código de verificación de 6 dígitos
router.post('/send-verification', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ code: 'AUTH_EMAIL_PASSWORD_REQUIRED', message: 'Correo y contraseña requeridos' });
    }

    // Verificar si el usuario ya existe en MongoDB
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ code: 'AUTH_EMAIL_ALREADY_REGISTERED', message: 'El correo electrónico ya está registrado' });
    }

    // Generar código OTP aleatorio de 6 dígitos
    const code = Math.floor(100000 + Math.random() * 900000).toString();

    // Cifrar la contraseña desde este momento para no guardarla en texto plano
    const salt = await bcryptjs.genSalt(10);
    const hashedPassword = await bcryptjs.hash(password, salt);

    // Guardar datos temporales con expiración de 10 minutos
    pendingVerifications.set(email.toLowerCase(), {
      code,
      hashedPassword,
      expiresAt: Date.now() + 10 * 60 * 1000,
    });

    // Enviar correo si Nodemailer está configurado, o imprimir en consola en modo desarrollo
    if (transporter) {
      await transporter.sendMail({
        from: `"cempa.ai" <${process.env.SMTP_USER}>`,
        to: email,
        subject: `${code} es tu código de verificación de cempa.ai`,
        html: `
          <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; background: #0f172a; color: #f8fafc; border-radius: 12px;">
            <h2 style="color: #f97316; margin-bottom: 12px;">Bienvenido a cempa.ai</h2>
            <p style="color: #cbd5e1; font-size: 14px;">Usa el siguiente código de 6 dígitos para verificar tu cuenta y reclamar tus ${INITIAL_FREE_TRIAL_CREDITS} créditos gratuitos:</p>
            <div style="background: #1e293b; padding: 16px; text-align: center; font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #ffffff; border-radius: 8px; margin: 20px 0;">
              ${code}
            </div>
            <p style="color: #64748b; font-size: 12px;">Este código expira en 10 minutos. Si no solicitaste esta cuenta, puedes ignorar este correo.</p>
          </div>
        `,
      });
    } else {
      console.log(`\n🔑 [DEV OTP] Código de verificación para ${email}: ${code}\n`);
    }

    return res.status(200).json({
      success: true,
      message: 'Código de verificación enviado',
    });
  } catch (error) {
    console.error('Error en /api/auth/send-verification:', error);
    return res.status(500).json({ code: 'AUTH_CODE_SEND_FAILED', message: 'Error al enviar el código de verificación' });
  }
});

// PASO B: Verificar código OTP, guardar nombre y crear usuario definitivo
router.post('/verify-and-register', async (req, res) => {
  try {
    const { email, code, name } = req.body;

    if (!email || !code || !name) {
      return res.status(400).json({ code: 'AUTH_REQUIRED_FIELDS', message: 'Todos los campos son obligatorios' });
    }

    const record = pendingVerifications.get(email.toLowerCase());

    if (!record) {
      return res.status(400).json({ code: 'AUTH_CODE_NOT_REQUESTED', message: 'No hay una solicitud de registro pendiente para este correo' });
    }

    if (Date.now() > record.expiresAt) {
      pendingVerifications.delete(email.toLowerCase());
      return res.status(400).json({ code: 'AUTH_CODE_EXPIRED', message: 'El código ha expirado. Solicita uno nuevo.' });
    }

    if (record.code !== code.trim()) {
      return res.status(400).json({ code: 'AUTH_CODE_INVALID', message: 'Código de verificación incorrecto' });
    }

    // Verificar nuevamente por seguridad que no se haya creado mientras tanto
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      pendingVerifications.delete(email.toLowerCase());
      return res.status(400).json({ code: 'AUTH_EMAIL_ALREADY_REGISTERED', message: 'El correo electrónico ya está registrado' });
    }

    // Crear el usuario definitivo en MongoDB con sus 50 créditos
    const newUser = new User({
      name: name.trim(),
      email,
      password: record.hashedPassword,
      credits: INITIAL_FREE_TRIAL_CREDITS,
      plan: 'free_trial',
    });

    await newUser.save();

    // Limpiar el registro temporal
    pendingVerifications.delete(email.toLowerCase());

    getSession().issue(res, newUser);
    return res.status(201).json({
      message: 'Cuenta verificada y creada exitosamente',
      user: {
        name: newUser.name,
        email: newUser.email,
        credits: newUser.credits,
        plan: newUser.plan,
      },
    });
  } catch (error) {
    console.error('Error en /api/auth/verify-and-register:', error);
    return res.status(500).json({ code: 'AUTH_VERIFICATION_FAILED', message: 'Error interno al verificar la cuenta' });
  }
});

// =========================================================================
// RUTAS EXISTENTES (INTACTAS)
// =========================================================================

// 1. REGISTRO (Sign Up)
router.post('/register', async (req, res) => {
  try {
    const { email, password, confirmPassword } = req.body;

    if (!email || !password || !confirmPassword) {
      return res.status(400).json({ code: 'AUTH_REQUIRED_FIELDS', error: 'Todos los campos son obligatorios' });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({ code: 'AUTH_PASSWORD_MISMATCH', error: 'Las contraseñas no coinciden' });
    }

    // Verificar si el usuario ya existe
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ code: 'AUTH_EMAIL_ALREADY_REGISTERED', error: 'El correo electrónico ya está registrado' });
    }

    // Cifrar la contraseña
    const salt = await bcryptjs.genSalt(10);
    const hashedPassword = await bcryptjs.hash(password, salt);

    // Generar nombre por defecto basado en el correo
    const mockName = email.split('@')[0] || 'Creator';
    const formattedName = mockName.charAt(0).toUpperCase() + mockName.slice(1);

    // Crear y guardar el nuevo usuario
    const newUser = new User({
      name: formattedName,
      email,
      password: hashedPassword,
      credits: INITIAL_FREE_TRIAL_CREDITS,
      plan: 'free_trial',
    });

    await newUser.save();

    res.status(201).json({
      message: 'Usuario registrado exitosamente',
      user: {
        name: newUser.name,
        email: newUser.email,
        credits: newUser.credits,
        plan: newUser.plan,
      }
    });

  } catch (error) {
    console.error('Error en /api/auth/register:', error);
    res.status(500).json({ code: 'AUTH_UNAVAILABLE', error: 'Error interno del servidor' });
  }
});

// 2. INICIO DE SESIÓN (Login)
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ code: 'AUTH_EMAIL_PASSWORD_REQUIRED', error: 'Correo y contraseña requeridos' });
    }

    // Buscar usuario
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ code: 'INVALID_CREDENTIALS' });
    }

    // Validar contraseña
    const isMatch = await bcryptjs.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ code: 'INVALID_CREDENTIALS' });
    }

    getSession().issue(res, user);
    res.status(200).json({
      message: 'Login exitoso',
      user: getSession().profile(user)
    });

  } catch (error) {
    console.error('Error en /api/auth/login:', error);
    res.status(500).json({ code: 'AUTH_UNAVAILABLE', error: 'Error interno del servidor' });
  }
});

// Ruta para descontar créditos en tu backend (Express)
router.post('/deduct-credit', (req, res, next) => getSession().requireSession(req, res, next), (req, res) => {
  const amount = req.body?.amount;
  const policy = CREDIT_CONFIG.byPlan[req.identity.plan];
  if (amount !== undefined && (!Number.isSafeInteger(amount) || amount <= 0 || amount !== policy.videoCreditCost)) {
    return res.status(400).json({ code: 'INVALID_DEBIT_AMOUNT' });
  }
  return res.status(409).json({ code: 'GENERATION_JOB_REQUIRED' });
});

async function handleGoogleLogin(req, res) {
  try {
    const { token, credential } = req.body;

    let email = null;
    let name = null;
    let googleId = null;
    let verifiedEmail = false;

    if (credential) {
      if (!process.env.GOOGLE_CLIENT_ID) {
        return res.status(503).json({ code: 'AUTH_UNAVAILABLE' });
      }
      const ticket = await googleClient.verifyIdToken({
        idToken: credential,
        audience: process.env.GOOGLE_CLIENT_ID,
      });
      const payload = ticket.getPayload();
      verifiedEmail = payload?.email_verified === true;
      email = payload?.email || null;
      name = payload?.name || null;
      googleId = payload?.sub || null;
    } else if (token) {
      const tokenInfo = await googleClient.getTokenInfo(token);
      if (!process.env.GOOGLE_CLIENT_ID || tokenInfo.aud !== process.env.GOOGLE_CLIENT_ID) {
        return res.status(401).json({ code: 'INVALID_CREDENTIALS' });
      }
      const googleUserResponse = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!googleUserResponse.ok) return res.status(401).json({ code: 'INVALID_CREDENTIALS' });
      const googleProfile = await googleUserResponse.json();
      verifiedEmail = googleProfile?.email_verified === true;
      email = googleProfile?.email || null;
      name = googleProfile?.name || null;
      googleId = googleProfile?.sub || null;
    } else {
      return res.status(400).json({ code: 'INVALID_CREDENTIALS', message: 'Token o credencial de Google requerida' });
    }

    if (!email || !googleId || !verifiedEmail) {
      return res.status(401).json({ code: 'INVALID_CREDENTIALS' });
    }

    let user = await User.findOne({ email });

    if (!user) {
      const defaultName = email.split('@')[0] || 'Creator';
      const formattedName = name || (defaultName.charAt(0).toUpperCase() + defaultName.slice(1));

      // Generar un password aleatorio seguro para cumplir con la validación de Mongoose
      const randomPassword = randomBytes(32).toString('base64url');
      const salt = await bcryptjs.genSalt(10);
      const hashedPassword = await bcryptjs.hash(randomPassword, salt);

      user = await User.create({
        name: formattedName,
        email,
        password: hashedPassword,
        credits: INITIAL_FREE_TRIAL_CREDITS,
        plan: 'free_trial',
        googleId,
      });
    }

    getSession().issue(res, user);
    res.status(200).json({
      message: 'Autenticación exitosa con Google',
      user: getSession().profile(user),
    });
  } catch (error) {
    console.error('Google OAuth failed:', error.name);
    res.status(401).json({ code: 'INVALID_CREDENTIALS' });
  }
}

router.post('/google', handleGoogleLogin);
module.exports = router;
module.exports.handleGoogleLogin = handleGoogleLogin;
