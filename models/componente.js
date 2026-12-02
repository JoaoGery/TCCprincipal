import mongoose from 'mongoose';

const ComponenteSchema = new mongoose.Schema({
  nome: { type: String, required: true, trim: true },
  categoria: { 
    type: String, 
    enum: ['Processador', 'RAM', 'SSD', 'HDD', 'Fonte', 'Placa-Mãe', 'Cooler', 'Placa de Vídeo', 'Outro'],
    required: true 
  },
  quantidadeDisponivel: { type: Number, required: true, default: 0, min: 0 },
  precoUnitario: { type: Number, required: true, min: 0 },
  descricao: { type: String, trim: true },
  fornecedor: { type: String, trim: true },
  estoqueLegadoMigrado: { type: Boolean, default: true },
  lotes: [{
    numeroLote: { type: String, trim: true, default: '' },
    numeroNotaFiscal: { type: String, trim: true, default: '' },
    chaveAcesso: { type: String, trim: true, default: '' },
    dataNotaFiscal: { type: Date },
    fornecedor: { type: String, trim: true, default: '' },
    dataEntrada: { type: Date, default: Date.now },
    quantidadeEntrada: { type: Number, required: true, min: 1 },
    quantidadeDisponivel: { type: Number, required: true, min: 0 },
    precoUnitario: { type: Number, required: true, min: 0 },
    origem: {
      type: String,
      enum: ['nota_fiscal', 'entrada_manual', 'saldo_inicial', 'saldo_legado', 'devolucao_sem_rastreio'],
      default: 'entrada_manual'
    }
  }]
}, { timestamps: true });

export default mongoose.model('Componente', ComponenteSchema);
