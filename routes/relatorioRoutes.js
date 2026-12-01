import express from 'express';
import { ensureAuthenticated } from '../middlewares/auth.js';
import * as relatorioController from '../controllers/relatorio.js';

const router = express.Router();

router.use(ensureAuthenticated);
router.get('/', relatorioController.list);
router.get('/exportar.csv', relatorioController.exportCsv);

export default router;
