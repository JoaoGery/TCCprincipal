import Manutencao, { SERVICE_TYPE_LABELS } from '../models/manutencao.js';
import { sanitizeText } from '../utils/validators.js';

const STATUS_LABELS = {
  em_analise: 'Em análise',
  aguardando_aprovacao: 'Aguardando aprovação',
  orcamento_aprovado: 'Orçamento aprovado',
  orcamento_recusado: 'Orçamento recusado',
  em_reparo: 'Em reparo',
  concluido: 'Concluído',
  entregue: 'Entregue'
};

const validStatuses = Object.keys(STATUS_LABELS);

const parseDate = (value, endOfDay = false) => {
  if (!value) return null;
  const date = new Date(`${value}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}`);
  return Number.isNaN(date.getTime()) ? null : date;
};

const reportFilter = (req) => {
  const dataInicial = sanitizeText(req.query.dataInicial);
  const dataFinal = sanitizeText(req.query.dataFinal);
  const status = sanitizeText(req.query.status);
  const inicio = parseDate(dataInicial);
  const fim = parseDate(dataFinal, true);
  const filtro = {};

  if (inicio || fim) {
    filtro.dataEntrada = {};
    if (inicio) filtro.dataEntrada.$gte = inicio;
    if (fim) filtro.dataEntrada.$lte = fim;
  }
  if (validStatuses.includes(status)) filtro.status = status;

  return { filtro, dataInicial, dataFinal, status };
};

export const list = async (req, res) => {
  try {
    const { filtro, dataInicial, dataFinal, status } = reportFilter(req);
    const ordens = await Manutencao.find(filtro)
      .populate('cliente')
      .sort({ dataEntrada: -1 })
      .lean();

    const totalOrdens = ordens.length;
    const valorTotal = ordens.reduce((sum, ordem) => sum + Number(ordem.valorTotal || 0), 0);
    const ordensConcluidas = ordens.filter(ordem => ['concluido', 'entregue'].includes(ordem.status));
    const faturamentoConcluido = ordensConcluidas
      .reduce((sum, ordem) => sum + Number(ordem.valorTotal || 0), 0);

    const porStatus = validStatuses.map(key => ({
      chave: key,
      label: STATUS_LABELS[key],
      quantidade: ordens.filter(ordem => ordem.status === key).length
    }));

    res.render('relatorio/list', {
      ordens,
      porStatus,
      totalOrdens,
      valorTotal,
      faturamentoConcluido,
      dataInicial,
      dataFinal,
      status,
      statusLabels: STATUS_LABELS
    });
  } catch (err) {
    console.error(err);
    res.status(500).send('Erro ao gerar relatório.');
  }
};

export const exportCsv = async (req, res) => {
  try {
    const { filtro, dataInicial, dataFinal } = reportFilter(req);
    const ordens = await Manutencao.find(filtro).populate('cliente').sort({ dataEntrada: -1 }).lean();

    const escapeCsv = (value) => {
      const text = String(value ?? '');
      return `"${text.replace(/"/g, '""')}"`;
    };

    const linhas = [
      ['OS', 'Entrada', 'Cliente', 'Equipamento', 'Tipo de serviço', 'Status', 'Valor', 'Conclusão', 'Saída'],
      ...ordens.map(ordem => [
        ordem.numeroOrdem || '',
        ordem.dataEntrada ? new Date(ordem.dataEntrada).toLocaleDateString('pt-BR') : '',
        ordem.cliente?.nome || '',
        `${ordem.marcaComputador || ''} ${ordem.modeloComputador || ''}`.trim(),
        SERVICE_TYPE_LABELS[ordem.tipoServico] || '',
        STATUS_LABELS[ordem.status] || ordem.status || '',
        Number(ordem.valorTotal || 0).toFixed(2).replace('.', ','),
        (ordem.dataConclusao || (ordem.status === 'concluido' ? ordem.dataSaida : null))
          ? new Date(ordem.dataConclusao || ordem.dataSaida).toLocaleDateString('pt-BR')
          : '',
        ordem.status === 'entregue' && ordem.dataSaida
          ? new Date(ordem.dataSaida).toLocaleDateString('pt-BR')
          : ''
      ])
    ];

    const csv = '\uFEFF' + linhas.map(linha => linha.map(escapeCsv).join(';')).join('\r\n');
    const suffix = [dataInicial, dataFinal].filter(Boolean).join('-') || 'todas';
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="relatorio-os-${suffix}.csv"`);
    res.status(200).send(csv);
  } catch (err) {
    console.error(err);
    res.status(500).send('Erro ao exportar relatório.');
  }
};
