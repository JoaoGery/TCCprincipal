import Componente from '../models/componente.js';
import Manutencao from '../models/manutencao.js';
import { parsePositiveNumber, sanitizeText } from '../utils/validators.js';
import { setFlash } from '../utils/flash.js';
import { ensureLegacyStock } from '../utils/stock.js';

const componentData = (body = {}, includeQuantity = false) => {
  const data = {
    nome: sanitizeText(body.nome),
    categoria: sanitizeText(body.categoria),
    precoUnitario: parsePositiveNumber(body.precoUnitario),
    descricao: sanitizeText(body.descricao),
    fornecedor: sanitizeText(body.fornecedor)
  };
  if (includeQuantity) data.quantidadeDisponivel = parsePositiveNumber(body.quantidadeDisponivel);
  return data;
};

export const list = async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    const categoria = (req.query.categoria || '').trim();
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = 10;
    const filtro = {};

    if (q) {
      filtro.$or = [
        { nome: { $regex: q, $options: 'i' } },
        { fornecedor: { $regex: q, $options: 'i' } },
        { descricao: { $regex: q, $options: 'i' } }
      ];
    }

    if (categoria) {
      filtro.categoria = categoria;
    }

    const total = await Componente.countDocuments(filtro);
    const pages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, pages);
    const componentes = await Componente.find(filtro).sort({ nome: 1 }).skip((safePage - 1) * limit).limit(limit).lean();
    const pagination = { page: safePage, pages, total, hasPrevious: safePage > 1, hasNext: safePage < pages };
    res.render('componente/list', { componentes, q, categoria, pagination });
  } catch (err) {
    console.error(err);
    res.status(500).send('Erro ao listar componentes');
  }
};

export const view = async (req, res) => {
  try {
    const componente = await ensureLegacyStock(req.params.id);
    if (!componente) return res.status(404).send('Componente não encontrado');
    res.render('componente/view', { componente });
  } catch (err) {
    console.error(err);
    res.status(500).send('Erro ao buscar componente');
  }
};

export const formCreate = (req, res) => {
  res.render('componente/form', { componente: {}, error: null });
};

export const create = async (req, res) => {
  try {
    const data = componentData(req.body, true);

    if (!data.nome || !data.categoria) {
      return res.status(400).render('componente/form', {
        componente: data,
        error: 'Informe o nome e a categoria do componente.'
      });
    }

    if (!Number.isInteger(data.quantidadeDisponivel)) {
      return res.status(400).render('componente/form', {
        componente: data,
        error: 'Informe uma quantidade inteira e não negativa.'
      });
    }

    const lotes = data.quantidadeDisponivel > 0 ? [{
      numeroLote: '',
      numeroNotaFiscal: '',
      chaveAcesso: '',
      fornecedor: data.fornecedor || '',
      dataEntrada: new Date(),
      quantidadeEntrada: data.quantidadeDisponivel,
      quantidadeDisponivel: data.quantidadeDisponivel,
      precoUnitario: data.precoUnitario,
      origem: 'saldo_inicial'
    }] : [];
    await Componente.create({ ...data, estoqueLegadoMigrado: true, lotes });
    setFlash(req, 'success', 'Componente cadastrado no estoque.');
    return res.redirect('/componentes');
  } catch (err) {
    console.error(err);
    res.status(400).render('componente/form', { componente: req.body, error: 'Erro ao criar componente.' });
  }
};

export const formEdit = async (req, res) => {
  try {
    const componente = await Componente.findById(req.params.id).lean();
    if (!componente) return res.status(404).send('Componente não encontrado');
    res.render('componente/form', { componente, error: null });
  } catch (err) {
    console.error(err);
    res.status(500).send('Erro ao abrir edição');
  }
};

export const update = async (req, res) => {
  try {
    const update = componentData(req.body);

    if (!update.nome || !update.categoria) {
      return res.status(400).render('componente/form', {
        componente: { ...update, _id: req.params.id },
        error: 'Informe o nome e a categoria do componente.'
      });
    }

    Object.keys(update).forEach(k => update[k] === undefined && delete update[k]);

    const componente = await Componente.findByIdAndUpdate(req.params.id, update, { runValidators: true, new: true });
    if (!componente) return res.status(404).render('error', { statusCode: 404, title: 'Componente não encontrado', message: 'O componente que você tentou atualizar não existe.' });
    setFlash(req, 'success', 'Componente atualizado com sucesso.');
    return res.redirect('/componentes');
  } catch (err) {
    console.error(err);
    res.status(400).render('componente/form', { componente: { ...req.body, _id: req.params.id }, error: 'Erro ao atualizar componente.' });
  }
};

export const formStockEntry = async (req, res) => {
  try {
    const componente = await ensureLegacyStock(req.params.id);
    if (!componente) return res.status(404).send('Componente não encontrado');
    res.render('componente/entrada', { componente, error: null, entrada: {} });
  } catch (err) {
    console.error(err);
    res.status(500).send('Erro ao abrir entrada de estoque');
  }
};

export const registerStockEntry = async (req, res) => {
  try {
    const componente = await ensureLegacyStock(req.params.id);
    if (!componente) return res.status(404).send('Componente não encontrado');

    const entrada = {
      numeroLote: sanitizeText(req.body.numeroLote),
      numeroNotaFiscal: sanitizeText(req.body.numeroNotaFiscal),
      chaveAcesso: sanitizeText(req.body.chaveAcesso).replace(/\s/g, ''),
      fornecedor: sanitizeText(req.body.fornecedor),
      quantidade: Number(req.body.quantidade),
      precoUnitario: Number(req.body.precoUnitario),
      dataNotaFiscal: sanitizeText(req.body.dataNotaFiscal)
    };

    if (!Number.isInteger(entrada.quantidade) || entrada.quantidade < 1) {
      return res.status(400).render('componente/entrada', {
        componente,
        entrada,
        error: 'Informe uma quantidade inteira maior que zero.'
      });
    }
    if (!Number.isFinite(entrada.precoUnitario) || entrada.precoUnitario < 0) {
      return res.status(400).render('componente/entrada', {
        componente,
        entrada,
        error: 'Informe um preço unitário válido.'
      });
    }
    if (entrada.chaveAcesso && !/^\d{44}$/.test(entrada.chaveAcesso)) {
      return res.status(400).render('componente/entrada', {
        componente,
        entrada,
        error: 'A chave de acesso da NF-e deve conter 44 dígitos.'
      });
    }

    const dataNotaFiscal = entrada.dataNotaFiscal
      ? new Date(`${entrada.dataNotaFiscal}T12:00:00`)
      : null;
    if (entrada.dataNotaFiscal && Number.isNaN(dataNotaFiscal.getTime())) {
      return res.status(400).render('componente/entrada', {
        componente,
        entrada,
        error: 'Informe uma data de emissão válida.'
      });
    }

    const possuiNota = Boolean(entrada.numeroNotaFiscal || entrada.chaveAcesso);
    const result = await Componente.updateOne({ _id: componente._id }, {
      $inc: { quantidadeDisponivel: entrada.quantidade },
      $push: {
        lotes: {
          numeroLote: entrada.numeroLote,
          numeroNotaFiscal: entrada.numeroNotaFiscal,
          chaveAcesso: entrada.chaveAcesso,
          dataNotaFiscal,
          fornecedor: entrada.fornecedor || componente.fornecedor || '',
          dataEntrada: new Date(),
          quantidadeEntrada: entrada.quantidade,
          quantidadeDisponivel: entrada.quantidade,
          precoUnitario: entrada.precoUnitario,
          origem: possuiNota ? 'nota_fiscal' : 'entrada_manual'
        }
      }
    });

    if (!result.modifiedCount) return res.status(404).send('Componente não encontrado');
    setFlash(req, 'success', 'Entrada de estoque registrada com lote e dados fiscais.');
    return res.redirect(`/componentes/${componente._id}`);
  } catch (err) {
    console.error(err);
    res.status(500).send('Erro ao registrar entrada de estoque');
  }
};

export const remove = async (req, res) => {
  try {
    const componente = await Componente.findById(req.params.id);
    if (!componente) return res.redirect('/componentes');

    const emUso = await Manutencao.exists({ componentes: componente._id });
    if (emUso) {
      setFlash(req, 'warning', 'Este componente está vinculado a uma ordem de serviço e não pode ser excluído.');
      return res.redirect('/componentes');
    }

    await Componente.findByIdAndDelete(req.params.id);
    setFlash(req, 'success', 'Componente excluído do estoque.');
    return res.redirect('/componentes');
  } catch (err) {
    console.error(err);
    res.status(500).send('Erro ao excluir componente');
  }
};
