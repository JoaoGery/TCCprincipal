import mongoose from 'mongoose';

export const SERVICE_TYPE_LABELS = {
  diagnostico: 'Diagnóstico',
  limpeza: 'Limpeza',
  formatacao: 'Formatação/reinstalação',
  instalacao_configuracao: 'Instalação/configuração',
  reparo: 'Reparo',
  troca_componente: 'Troca de componente',
  manutencao_preventiva: 'Manutenção preventiva',
  outro: 'Outro'
};

const ManutencaoSchema = new mongoose.Schema({
  numeroOrdem: { type: String, unique: true, sparse: true, trim: true },
  cliente: { type: mongoose.Schema.Types.ObjectId, ref: 'Cliente', required: true },
  marcaComputador: { type: String, required: true, trim: true },
  modeloComputador: { type: String, required: true, trim: true },
  descricaoProblema: { type: String, required: true, trim: true },
  tipoServico: { type: String, enum: Object.keys(SERVICE_TYPE_LABELS) },
  diagnosticoTecnico: { type: String, trim: true },
  dataEntrada: { type: Date, default: Date.now },
  dataConclusao: { type: Date },
  dataSaida: { type: Date },
  status: { 
    type: String, 
    enum: ['em_analise', 'aguardando_aprovacao', 'orcamento_aprovado', 'orcamento_recusado', 'em_reparo', 'concluido', 'entregue'],
    default: 'em_analise' 
  },
  itensOrcamento: [{
    componente: { type: mongoose.Schema.Types.ObjectId, ref: 'Componente' },
    descricao: { type: String, required: true, trim: true },
    quantidade: { type: Number, required: true, min: 1, default: 1 },
    valorUnitario: { type: Number, required: true, min: 0, default: 0 }
  }],
  valorMaoDeObra: { type: Number, default: 0, min: 0 },
  tokenAprovacaoHash: { type: String, select: false },
  codigoAprovacao: { type: String, select: false },
  tokenAprovacaoExpiraEm: { type: Date },
  aprovadoEm: { type: Date },
  recusadoEm: { type: Date },
  estoqueBaixado: { type: Boolean },
  componentes: [{ 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Componente' 
  }],
  componentesUsados: [{
    componente: { type: mongoose.Schema.Types.ObjectId, ref: 'Componente', required: true },
    quantidade: { type: Number, required: true, min: 1, default: 1 },
    quantidadeSemRastreabilidade: { type: Number, min: 0, default: 0 },
    lotes: [{
      loteId: { type: mongoose.Schema.Types.ObjectId },
      quantidade: { type: Number, required: true, min: 1 },
      numeroLote: { type: String, trim: true, default: '' },
      numeroNotaFiscal: { type: String, trim: true, default: '' },
      chaveAcesso: { type: String, trim: true, default: '' },
      dataNotaFiscal: { type: Date },
      fornecedor: { type: String, trim: true, default: '' },
      origem: { type: String, trim: true, default: '' }
    }]
  }],
  historico: [{
    data: { type: Date, default: Date.now },
    tipo: { type: String, trim: true, default: 'Atualização' },
    descricao: { type: String, required: true, trim: true },
    usuario: { type: String, trim: true }
  }],
  valorTotal: { type: Number, default: 0, min: 0 },
  observacoes: { type: String, trim: true }
}, { timestamps: true });

export default mongoose.model('Manutencao', ManutencaoSchema);
