import Componente from '../models/componente.js';

const stockError = message => {
  const error = new Error(message);
  error.name = 'StockError';
  return error;
};

const componentId = value => String(value?._id || value);

const lotSnapshot = (lote, quantidade) => ({
  loteId: lote._id,
  quantidade,
  numeroLote: lote.numeroLote || '',
  numeroNotaFiscal: lote.numeroNotaFiscal || '',
  chaveAcesso: lote.chaveAcesso || '',
  dataNotaFiscal: lote.dataNotaFiscal || null,
  fornecedor: lote.fornecedor || '',
  origem: lote.origem || 'entrada_manual'
});

export const ensureLegacyStock = async id => {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const componente = await Componente.findById(id).lean();
    if (!componente) return null;
    if (componente.estoqueLegadoMigrado === true) return componente;

    const lotes = componente.lotes || [];
    const saldoEmLotes = lotes.reduce((total, lote) => total + Number(lote.quantidadeDisponivel || 0), 0);
    const saldoSemRastreio = Math.max(0, Number(componente.quantidadeDisponivel || 0) - saldoEmLotes);
    const update = { $set: { estoqueLegadoMigrado: true } };

    if (saldoSemRastreio > 0) {
      update.$push = {
        lotes: {
          numeroLote: '',
          numeroNotaFiscal: '',
          chaveAcesso: '',
          fornecedor: componente.fornecedor || '',
          dataEntrada: new Date(),
          quantidadeEntrada: saldoSemRastreio,
          quantidadeDisponivel: saldoSemRastreio,
          precoUnitario: Number(componente.precoUnitario || 0),
          origem: 'saldo_legado'
        }
      };
    }

    const result = await Componente.updateOne({
      _id: id,
      estoqueLegadoMigrado: { $ne: true },
      quantidadeDisponivel: componente.quantidadeDisponivel
    }, update);

    if (result.modifiedCount) {
      return Componente.findById(id).lean();
    }
  }

  throw new Error('Não foi possível preparar o saldo antigo do componente para rastreabilidade.');
};

export const reserveComponentUsage = async (usage = []) => {
  const reserved = [];

  try {
    for (const item of usage) {
      const id = componentId(item.componente);
      const quantidade = Number(item.quantidade);
      const componente = await ensureLegacyStock(id);

      if (!componente) {
        throw stockError('Um dos componentes selecionados não foi encontrado. Atualize a página e tente novamente.');
      }

      const saldo = Number(componente.quantidadeDisponivel || 0);
      if (!Number.isInteger(quantidade) || quantidade < 1 || saldo < quantidade) {
        throw stockError(`Não há estoque suficiente para ${componente.nome}. Disponível: ${saldo}; solicitado: ${quantidade}.`);
      }

      const lotes = [...(componente.lotes || [])]
        .filter(lote => Number(lote.quantidadeDisponivel || 0) > 0)
        .sort((a, b) => {
          const legacyA = ['saldo_inicial', 'saldo_legado'].includes(a.origem) ? 0 : 1;
          const legacyB = ['saldo_inicial', 'saldo_legado'].includes(b.origem) ? 0 : 1;
          return legacyA - legacyB || new Date(a.dataEntrada || 0) - new Date(b.dataEntrada || 0);
        });
      const saldoEmLotes = lotes.reduce((total, lote) => total + Number(lote.quantidadeDisponivel || 0), 0);
      if (saldoEmLotes < quantidade) {
        throw stockError(`O saldo de ${componente.nome} precisa ser conferido antes de iniciar o reparo.`);
      }

      let restante = quantidade;
      const uso = { componente: id, quantidade: 0, quantidadeSemRastreabilidade: 0, lotes: [] };
      reserved.push(uso);

      for (const lote of lotes) {
        if (!restante) break;
        const quantidadeDoLote = Math.min(restante, Number(lote.quantidadeDisponivel || 0));
        const result = await Componente.updateOne({
          _id: id,
          quantidadeDisponivel: { $gte: quantidadeDoLote },
          lotes: { $elemMatch: { _id: lote._id, quantidadeDisponivel: { $gte: quantidadeDoLote } } }
        }, {
          $inc: {
            quantidadeDisponivel: -quantidadeDoLote,
            'lotes.$.quantidadeDisponivel': -quantidadeDoLote
          }
        });

        if (!result.modifiedCount) {
          throw stockError(`O estoque de ${componente.nome} mudou durante a operação. Atualize a página e tente novamente.`);
        }

        uso.lotes.push(lotSnapshot(lote, quantidadeDoLote));
        uso.quantidade += quantidadeDoLote;
        restante -= quantidadeDoLote;
      }

      if (restante > 0) {
        throw stockError(`Não foi possível identificar os lotes disponíveis de ${componente.nome}.`);
      }
    }

    return reserved;
  } catch (error) {
    await releaseComponentUsage(reserved);
    throw error;
  }
};

export const releaseComponentUsage = async (usage = []) => {
  for (const item of usage) {
    const id = componentId(item.componente);
    const allocations = Array.isArray(item.lotes) ? item.lotes : [];
    const allocatedQuantity = allocations.reduce((total, lote) => total + Number(lote.quantidade || 0), 0);
    const untrackedQuantity = Math.max(0, Number(item.quantidade || 0) - allocatedQuantity);

    for (const allocation of allocations) {
      const loteId = allocation.loteId || allocation._id;
      const quantidade = Math.floor(Number(allocation.quantidade || 0));
      if (!loteId || quantidade < 1) continue;

      const result = await Componente.updateOne({
        _id: id,
        'lotes._id': loteId
      }, {
        $inc: {
          quantidadeDisponivel: quantidade,
          'lotes.$.quantidadeDisponivel': quantidade
        }
      });

      if (!result.modifiedCount) {
        throw new Error('Não foi possível devolver uma peça ao lote original. Verifique o estoque do componente.');
      }
    }

    if (untrackedQuantity > 0) {
      const componente = await Componente.findById(id).select('fornecedor precoUnitario').lean();
      if (!componente) throw new Error('Não foi possível devolver o componente porque ele não existe mais.');

      await Componente.updateOne({ _id: id }, {
        $inc: { quantidadeDisponivel: untrackedQuantity },
        $push: {
          lotes: {
            numeroLote: '',
            numeroNotaFiscal: '',
            chaveAcesso: '',
            fornecedor: componente.fornecedor || '',
            dataEntrada: new Date(),
            quantidadeEntrada: untrackedQuantity,
            quantidadeDisponivel: untrackedQuantity,
            precoUnitario: Number(componente.precoUnitario || 0),
            origem: 'devolucao_sem_rastreio'
          }
        }
      });
    }
  }
};

export const reconcileComponentUsage = async (previousUsage = [], desiredUsage = []) => {
  const previousById = new Map(previousUsage.map(item => [componentId(item.componente), item]));
  const desiredById = new Map(desiredUsage.map(item => [componentId(item.componente), item]));
  const additions = [];
  const returns = [];
  const result = [];

  for (const [id, desired] of desiredById) {
    const previous = previousById.get(id);
    const previousQuantity = Number(previous?.quantidade || 0);
    const desiredQuantity = Number(desired.quantidade || 0);
    const entry = previous
      ? {
          ...previous,
          componente: id,
          quantidade: previousQuantity,
          lotes: [...(previous.lotes || [])],
          quantidadeSemRastreabilidade: Number(previous.quantidadeSemRastreabilidade || 0)
        }
      : { componente: id, quantidade: 0, quantidadeSemRastreabilidade: 0, lotes: [] };

    if (desiredQuantity > previousQuantity) {
      additions.push({ componente: id, quantidade: desiredQuantity - previousQuantity });
    } else if (desiredQuantity < previousQuantity) {
      let quantidadeRemover = previousQuantity - desiredQuantity;
      const semRastreio = Math.min(quantidadeRemover, entry.quantidadeSemRastreabilidade);
      if (semRastreio > 0) {
        returns.push({
          componente: id,
          quantidade: semRastreio,
          quantidadeSemRastreabilidade: semRastreio,
          lotes: []
        });
        entry.quantidadeSemRastreabilidade -= semRastreio;
        quantidadeRemover -= semRastreio;
      }

      while (quantidadeRemover > 0 && entry.lotes.length) {
        const lastAllocation = entry.lotes[entry.lotes.length - 1];
        const amount = Math.min(quantidadeRemover, Number(lastAllocation.quantidade || 0));
        returns.push({
          componente: id,
          quantidade: amount,
          quantidadeSemRastreabilidade: 0,
          lotes: [{ ...lastAllocation, quantidade: amount }]
        });
        lastAllocation.quantidade -= amount;
        quantidadeRemover -= amount;
        if (lastAllocation.quantidade <= 0) entry.lotes.pop();
      }
      if (quantidadeRemover > 0) {
        throw stockError('O histórico de consumo deste componente está incompleto. Confira os lotes antes de alterar a OS.');
      }
    }

    entry.quantidade = desiredQuantity;
    result.push(entry);
  }

  for (const [id, previous] of previousById) {
    if (!desiredById.has(id)) {
      returns.push(previous);
    }
  }

  const reservedAdditions = additions.length ? await reserveComponentUsage(additions) : [];
  const resultById = new Map(result.map(item => [componentId(item.componente), item]));

  for (const reserved of reservedAdditions) {
    const entry = resultById.get(componentId(reserved.componente));
    entry.lotes.push(...reserved.lotes);
  }

  try {
    if (returns.length) await releaseComponentUsage(returns);
  } catch (error) {
    await releaseComponentUsage(reservedAdditions);
    throw error;
  }

  return result.filter(item => item.quantidade > 0);
};
