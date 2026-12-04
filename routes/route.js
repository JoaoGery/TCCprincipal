import express from 'express';
import { ensureAuthenticated } from '../middlewares/auth.js';
const router = express.Router();
import controller from '../controllers/controller.js'

const controle = new controller();

router.get('/', (req, res, next) => {
  if (!req.session?.userId) {
    return controle.homesite(req, res, next);
  }

  return controle.home(req, res, next);
});
router.get('/site', controle.homesite)
router.post('/formulario', ensureAuthenticated, controle.formulario)

export default router
