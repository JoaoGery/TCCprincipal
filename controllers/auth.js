import { timingSafeEqual } from 'crypto';
import Usuario from '../models/Usuario.js';
import { normalizeEmail, sanitizeText, isValidEmail } from '../utils/validators.js';
import { setFlash } from '../utils/flash.js';

const getRegistrationCode = () => String(process.env.REGISTRATION_CODE || '').trim();

const isValidRegistrationCode = (providedCode, expectedCode) => {
  const provided = Buffer.from(String(providedCode || '').trim());
  const expected = Buffer.from(expectedCode);
  return provided.length === expected.length && timingSafeEqual(provided, expected);
};

const renderLogin = (res, statusCode, error) => res.status(statusCode).render('auth/login', {
  error,
  registrationEnabled: Boolean(getRegistrationCode())
});

export const showRegister = (req, res) => {
  if (!getRegistrationCode()) {
    setFlash(req, 'warning', 'O cadastro está fechado. Solicite um código de convite ao administrador.');
    return res.redirect('/auth/login');
  }

  res.render('auth/register', { error: null, user: {} });
};

export const register = async (req, res) => {
  try {
    const expectedCode = getRegistrationCode();
    if (!expectedCode) {
      setFlash(req, 'warning', 'O cadastro está fechado. Solicite um código de convite ao administrador.');
      return res.redirect('/auth/login');
    }

    const codigoConvite = String(req.body?.codigoConvite || '').trim();
    if (!isValidRegistrationCode(codigoConvite, expectedCode)) {
      return res.status(403).render('auth/register', {
        error: 'Código de convite inválido.',
        user: {
          nome: sanitizeText(req.body?.nome),
          email: normalizeEmail(req.body?.email)
        }
      });
    }

    const nome = sanitizeText(req.body?.nome);
    const email = normalizeEmail(req.body?.email);
    const senha = String(req.body?.senha || '');

    if (!nome || !email || !isValidEmail(email) || senha.length < 6) {
      return res.status(400).render('auth/register', {
        error: 'Informe um nome válido, um e-mail correto e uma senha com pelo menos 6 caracteres.',
        user: { nome, email }
      });
    }

    const usuarioExistente = await Usuario.findOne({ email });
    if (usuarioExistente) {
      return res.status(400).render('auth/register', {
        error: 'E-mail já cadastrado.',
        user: { nome, email }
      });
    }

    await Usuario.create({ nome, email, senha });
    setFlash(req, 'success', 'Cadastro realizado. Entre com suas credenciais para acessar o sistema.');
    return res.redirect('/auth/login');
  } catch (err) {
    console.error('Erro ao cadastrar usuário:', err);
    const msg = err.code === 11000 ? 'E-mail já cadastrado.' : 'Erro ao cadastrar usuário.';
    return res.status(400).render('auth/register', {
      error: msg,
      user: {
        nome: sanitizeText(req.body?.nome),
        email: normalizeEmail(req.body?.email)
      }
    });
  }
};

export const showLogin = (req, res) => {
  renderLogin(res, 200, null);
};

export const login = async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const senha = String(req.body?.senha || '');

    if (!email || !isValidEmail(email) || !senha) {
      return renderLogin(res, 400, 'Informe e-mail e senha válidos.');
    }

    const user = await Usuario.findOne({ email });
    if (!user) {
      return renderLogin(res, 400, 'Credenciais inválidas.');
    }

    const ok = await user.compareSenha(senha);
    if (!ok) {
      return renderLogin(res, 400, 'Credenciais inválidas.');
    }

    const returnTo = req.session.returnTo;
    await new Promise((resolve, reject) => {
      req.session.regenerate(error => error ? reject(error) : resolve());
    });

    req.session.userId = String(user._id);
    req.session.userNome = user.nome;
    return res.redirect(returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : '/');
  } catch (err) {
    console.error('Erro ao autenticar usuário:', err);
    return renderLogin(res, 500, 'Erro ao autenticar.');
  }
};

export const logout = (req, res) => {
  req.session.destroy(() => res.redirect('/auth/login'));
};
