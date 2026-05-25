import * as SQLite from "expo-sqlite";
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getClienteById } from './database';

// ============================================
// TIPOS
// ============================================

export type ConfiguracaoEmpresa = {
  nomeOficina: string;
  cnpj: string;
  endereco: string;
  telefone: string;
  email: string;
  responsavel: string;
  motorEcia: string;
  cidade: string;
  logo?: string;
  mensagemRodape?: string;
  garantiaMeses?: number;
  usarLogo?: boolean;
  usarAssinatura?: boolean;
  assinaturaEletronica?: string;
  modeloRecibo?: 'padrao' | 'lateral';  // NOVO CAMPO
};

export type DadosRecibo = {
  clienteId?: number;
  clienteNome: string;
  clienteTelefone: string;
  clienteEmail: string;
  clienteDocumento?: string;
  equipamento: string;
  descricao: string;
  valor: number;
  formaPagamento: string;
  observacoes: string;
  desconto?: number;
  acrescimo?: number;
};

export type ReciboSalvo = {
  id: number;
  numero: number;
  clienteId: number | null;
  clienteNome: string;
  clienteTelefone: string;
  clienteEmail: string;
  clienteDocumento: string | null;
  equipamento: string;
  descricao: string;
  valor: number;
  formaPagamento: string;
  observacoes: string;
  desconto: number;
  acrescimo: number;
  configEmpresaJson: string;
  dataEmissao: string;
  createdAt: string;
};

export type EstatisticaRecibos = {
  totalRecibos: number;
  totalValor: number;
  mediaValor: number;
  ultimoRecibo: ReciboSalvo | null;
  recibosPorMes: {
    mes: string;
    quantidade: number;
    valor: number;
  }[];
  formasPagamento: {
    forma: string;
    quantidade: number;
    valor: number;
  }[];
};

// ============================================
// CONFIGURAÇÕES PADRÃO
// ============================================

export const CONFIG_PADRAO: ConfiguracaoEmpresa = {
  nomeOficina: 'OFICINA DO SEU SOGRO',
  cnpj: '12.345.678/0001-90',
  endereco: 'Rua das Oficinas, 123 - Centro',
  telefone: '(11) 99999-9999',
  email: 'contato@oficinadoseusogro.com.br',
  responsavel: 'João Silva',
  motorEcia: '987654/SP',
  cidade: 'São Paulo/SP',
  garantiaMeses: 3,
  mensagemRodape: 'Este recibo serve como comprovante de pagamento',
  usarLogo: false,
  usarAssinatura: false,
  assinaturaEletronica: '',
  modeloRecibo: 'padrao'  // NOVO CAMPO PADRÃO
};

// ============================================
// CONSTANTES DE STORAGE
// ============================================

const CONFIG_STORAGE_KEY = '@recibo_config_empresa';
const HISTORICO_CONFIG_KEY = '@recibo_historico_config';

// ============================================
// INICIALIZAÇÃO DA TABELA
// ============================================

const db = SQLite.openDatabaseSync("oficina.db");

export async function initRecibosTable() {
  try {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS recibos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        numero INTEGER NOT NULL UNIQUE,
        clienteId INTEGER,
        clienteNome TEXT NOT NULL,
        clienteTelefone TEXT,
        clienteEmail TEXT,
        clienteDocumento TEXT,
        equipamento TEXT NOT NULL,
        descricao TEXT,
        valor REAL NOT NULL,
        formaPagamento TEXT NOT NULL,
        observacoes TEXT,
        desconto REAL DEFAULT 0,
        acrescimo REAL DEFAULT 0,
        configEmpresaJson TEXT NOT NULL,
        dataEmissao DATETIME DEFAULT CURRENT_TIMESTAMP,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (clienteId) REFERENCES clientes (id) ON DELETE SET NULL
      );
      
      CREATE INDEX IF NOT EXISTS idx_recibos_numero ON recibos(numero);
      CREATE INDEX IF NOT EXISTS idx_recibos_data ON recibos(dataEmissao);
      CREATE INDEX IF NOT EXISTS idx_recibos_cliente ON recibos(clienteId);
      CREATE INDEX IF NOT EXISTS idx_recibos_cliente_nome ON recibos(clienteNome);
    `);
    console.log("✅ Tabela 'recibos' inicializada!");
  } catch (error) {
    console.error("Erro ao criar tabela recibos:", error);
    throw error;
  }
}

// ============================================
// FUNÇÕES AUXILIARES
// ============================================

export async function getProximoNumeroRecibo(): Promise<number> {
  try {
    const result = await db.getFirstAsync(
      "SELECT MAX(numero) as maxNumero FROM recibos"
    );
    const maxNumero = (result as any)?.maxNumero || 0;
    return maxNumero + 1;
  } catch (error) {
    console.error("Erro ao obter próximo número:", error);
    return 1;
  }
}

export async function atualizarUltimoNumeroRecibo(numero: number): Promise<void> {
  console.log("Número atualizado:", numero);
}

export async function resetarNumeracaoRecibo(): Promise<void> {
  try {
    await db.runAsync("DELETE FROM recibos");
    console.log("✅ Numeração resetada!");
  } catch (error) {
    console.error("Erro ao resetar numeração:", error);
    throw error;
  }
}

// ============================================
// CRUD - RECIBOS
// ============================================

export async function salvarRecibo(recibo: {
  dados: DadosRecibo;
  configEmpresa: ConfiguracaoEmpresa;
  numero: number;
}): Promise<number> {
  try {
    let clienteNome = recibo.dados.clienteNome;
    let clienteTelefone = recibo.dados.clienteTelefone;
    let clienteEmail = recibo.dados.clienteEmail;
    let clienteDocumento = recibo.dados.clienteDocumento || null;
    
    if (recibo.dados.clienteId) {
      const cliente = await getClienteById(recibo.dados.clienteId);
      if (cliente) {
        clienteNome = (cliente as any).nome;
        clienteTelefone = (cliente as any).telefone;
      }
    }
    
    const result = await db.runAsync(
      `INSERT INTO recibos (
        numero, clienteId, clienteNome, clienteTelefone, clienteEmail, 
        clienteDocumento, equipamento, descricao, valor, formaPagamento, 
        observacoes, desconto, acrescimo, configEmpresaJson, dataEmissao
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      recibo.numero,
      recibo.dados.clienteId || null,
      clienteNome,
      clienteTelefone,
      clienteEmail,
      clienteDocumento,
      recibo.dados.equipamento,
      recibo.dados.descricao,
      recibo.dados.valor,
      recibo.dados.formaPagamento,
      recibo.dados.observacoes || "",
      recibo.dados.desconto || 0,
      recibo.dados.acrescimo || 0,
      JSON.stringify(recibo.configEmpresa),
      new Date().toISOString()
    );
    
    console.log("✅ Recibo salvo com sucesso!");
    return result.lastInsertRowId;
  } catch (error) {
    console.error("Erro ao salvar recibo:", error);
    throw error;
  }
}

export async function carregarRecibosSalvos(): Promise<ReciboSalvo[]> {
  try {
    const result = await db.getAllAsync(
      "SELECT * FROM recibos ORDER BY dataEmissao DESC"
    );
    return result as ReciboSalvo[];
  } catch (error) {
    console.error("Erro ao carregar recibos:", error);
    return [];
  }
}

export async function buscarReciboPorId(id: number): Promise<ReciboSalvo | null> {
  try {
    const result = await db.getFirstAsync(
      "SELECT * FROM recibos WHERE id = ?",
      id
    );
    return result as ReciboSalvo | null;
  } catch (error) {
    console.error("Erro ao buscar recibo:", error);
    return null;
  }
}

export async function buscarReciboPorNumero(numero: number): Promise<ReciboSalvo | null> {
  try {
    const result = await db.getFirstAsync(
      "SELECT * FROM recibos WHERE numero = ?",
      numero
    );
    return result as ReciboSalvo | null;
  } catch (error) {
    console.error("Erro ao buscar recibo por número:", error);
    return null;
  }
}

export async function buscarRecibosPorPeriodo(
  dataInicio: Date,
  dataFim: Date
): Promise<ReciboSalvo[]> {
  try {
    const result = await db.getAllAsync(
      "SELECT * FROM recibos WHERE DATE(dataEmissao) BETWEEN ? AND ? ORDER BY dataEmissao DESC",
      dataInicio.toISOString().split('T')[0],
      dataFim.toISOString().split('T')[0]
    );
    return result as ReciboSalvo[];
  } catch (error) {
    console.error("Erro ao buscar recibos por período:", error);
    return [];
  }
}

export async function buscarRecibosPorCliente(clienteId: number): Promise<ReciboSalvo[]> {
  try {
    const result = await db.getAllAsync(
      "SELECT * FROM recibos WHERE clienteId = ? ORDER BY dataEmissao DESC",
      clienteId
    );
    return result as ReciboSalvo[];
  } catch (error) {
    console.error("Erro ao buscar recibos por cliente:", error);
    return [];
  }
}

export async function buscarRecibosPorNomeCliente(nome: string): Promise<ReciboSalvo[]> {
  try {
    const result = await db.getAllAsync(
      "SELECT * FROM recibos WHERE clienteNome LIKE ? ORDER BY dataEmissao DESC",
      `%${nome}%`
    );
    return result as ReciboSalvo[];
  } catch (error) {
    console.error("Erro ao buscar recibos por nome:", error);
    return [];
  }
}

export async function removerRecibo(id: number): Promise<boolean> {
  try {
    await db.runAsync("DELETE FROM recibos WHERE id = ?", id);
    console.log("✅ Recibo removido!");
    return true;
  } catch (error) {
    console.error("Erro ao remover recibo:", error);
    return false;
  }
}

export async function limparTodosRecibos(): Promise<boolean> {
  try {
    await db.runAsync("DELETE FROM recibos");
    console.log("✅ Todos recibos removidos!");
    return true;
  } catch (error) {
    console.error("Erro ao limpar recibos:", error);
    return false;
  }
}

// ============================================
// ESTATÍSTICAS
// ============================================

export async function obterEstatisticasRecibos(): Promise<EstatisticaRecibos> {
  try {
    const totalStats = await db.getFirstAsync(`
      SELECT 
        COUNT(*) as totalRecibos,
        COALESCE(SUM(valor), 0) as totalValor,
        COALESCE(AVG(valor), 0) as mediaValor
      FROM recibos
    `) as any;
    
    const ultimoRecibo = await db.getFirstAsync(
      "SELECT * FROM recibos ORDER BY dataEmissao DESC LIMIT 1"
    ) as ReciboSalvo | null;
    
    const recibosPorMes = await db.getAllAsync(`
      SELECT 
        strftime('%Y-%m', dataEmissao) as mes,
        COUNT(*) as quantidade,
        COALESCE(SUM(valor), 0) as valor
      FROM recibos 
      WHERE dataEmissao >= DATE('now', '-6 months')
      GROUP BY strftime('%Y-%m', dataEmissao)
      ORDER BY mes DESC
    `) as any[];
    
    const formasPagamento = await db.getAllAsync(`
      SELECT 
        formaPagamento as forma,
        COUNT(*) as quantidade,
        COALESCE(SUM(valor), 0) as valor
      FROM recibos 
      GROUP BY formaPagamento
      ORDER BY quantidade DESC
    `) as any[];
    
    return {
      totalRecibos: totalStats?.totalRecibos || 0,
      totalValor: totalStats?.totalValor || 0,
      mediaValor: totalStats?.mediaValor || 0,
      ultimoRecibo: ultimoRecibo || null,
      recibosPorMes: recibosPorMes.map(r => ({
        mes: r.mes,
        quantidade: r.quantidade,
        valor: r.valor
      })),
      formasPagamento: formasPagamento.map(f => ({
        forma: f.forma,
        quantidade: f.quantidade,
        valor: f.valor
      }))
    };
  } catch (error) {
    console.error("Erro ao obter estatísticas:", error);
    return {
      totalRecibos: 0,
      totalValor: 0,
      mediaValor: 0,
      ultimoRecibo: null,
      recibosPorMes: [],
      formasPagamento: []
    };
  }
}

// ============================================
// BACKUP E RESTORE
// ============================================

export async function exportarBackupRecibos(): Promise<string> {
  try {
    const recibos = await carregarRecibosSalvos();
    return JSON.stringify(recibos, null, 2);
  } catch (error) {
    console.error("Erro ao exportar backup:", error);
    throw error;
  }
}

export async function importarBackupRecibos(backupJson: string): Promise<boolean> {
  try {
    const recibos = JSON.parse(backupJson);
    
    if (!Array.isArray(recibos)) {
      throw new Error("Formato de backup inválido");
    }
    
    await db.execAsync("BEGIN TRANSACTION");
    
    for (const recibo of recibos) {
      await db.runAsync(
        `INSERT OR REPLACE INTO recibos (
          id, numero, clienteId, clienteNome, clienteTelefone, clienteEmail,
          clienteDocumento, equipamento, descricao, valor, formaPagamento,
          observacoes, desconto, acrescimo, configEmpresaJson, dataEmissao, createdAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        recibo.id,
        recibo.numero,
        recibo.clienteId,
        recibo.clienteNome,
        recibo.clienteTelefone,
        recibo.clienteEmail,
        recibo.clienteDocumento,
        recibo.equipamento,
        recibo.descricao,
        recibo.valor,
        recibo.formaPagamento,
        recibo.observacoes,
        recibo.desconto || 0,
        recibo.acrescimo || 0,
        recibo.configEmpresaJson,
        recibo.dataEmissao || new Date().toISOString(),
        recibo.createdAt || new Date().toISOString()
      );
    }
    
    await db.execAsync("COMMIT");
    console.log("✅ Backup importado com sucesso!");
    return true;
  } catch (error) {
    console.error("Erro ao importar backup:", error);
    await db.execAsync("ROLLBACK");
    return false;
  }
}

// ============================================
// UTILITÁRIOS
// ============================================

export function gerarIdRecibo(): string {
  return Date.now().toString() + '-' + Math.random().toString(36).substr(2, 9);
}

export function formatarValorRecibo(valor: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(valor);
}

export function validarConfiguracao(config: ConfiguracaoEmpresa): { valido: boolean; erros: string[] } {
  const erros: string[] = [];
  
  if (!config.nomeOficina.trim()) erros.push('Nome da oficina é obrigatório');
  if (!config.cnpj.trim()) erros.push('CNPJ é obrigatório');
  if (!config.endereco.trim()) erros.push('Endereço é obrigatório');
  if (!config.telefone.trim()) erros.push('Telefone é obrigatório');
  if (!config.cidade.trim()) erros.push('Cidade é obrigatória');
  
  return {
    valido: erros.length === 0,
    erros
  };
}

// ============================================
// FUNÇÕES DE CONFIGURAÇÃO DA EMPRESA
// ============================================

export async function salvarConfiguracaoEmpresa(config: ConfiguracaoEmpresa): Promise<void> {
  try {
    await AsyncStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
    await salvarHistoricoConfig(config);
  } catch (error) {
    console.error('Erro ao salvar configuração:', error);
    throw error;
  }
}

export async function carregarConfiguracaoEmpresa(): Promise<ConfiguracaoEmpresa> {
  try {
    const saved = await AsyncStorage.getItem(CONFIG_STORAGE_KEY);
    if (saved) {
      return JSON.parse(saved);
    }
    return CONFIG_PADRAO;
  } catch (error) {
    console.error('Erro ao carregar configuração:', error);
    return CONFIG_PADRAO;
  }
}

async function salvarHistoricoConfig(config: ConfiguracaoEmpresa): Promise<void> {
  try {
    const historico = await carregarHistoricoConfig();
    const novoHistorico = [config, ...historico.filter(h => 
      h.nomeOficina !== config.nomeOficina || 
      h.cnpj !== config.cnpj
    )];
    const historicoLimitado = novoHistorico.slice(0, 5);
    await AsyncStorage.setItem(HISTORICO_CONFIG_KEY, JSON.stringify(historicoLimitado));
  } catch (error) {
    console.error('Erro ao salvar histórico:', error);
  }
}

export async function carregarHistoricoConfig(): Promise<ConfiguracaoEmpresa[]> {
  try {
    const saved = await AsyncStorage.getItem(HISTORICO_CONFIG_KEY);
    if (saved) {
      return JSON.parse(saved);
    }
    return [];
  } catch (error) {
    console.error('Erro ao carregar histórico:', error);
    return [];
  }
}

export async function limparTodosDadosRecibos(): Promise<boolean> {
  try {
    await limparTodosRecibos();
    await AsyncStorage.removeItem(CONFIG_STORAGE_KEY);
    await AsyncStorage.removeItem(HISTORICO_CONFIG_KEY);
    console.log("✅ Todos dados de recibos limpos!");
    return true;
  } catch (error) {
    console.error("Erro ao limpar dados:", error);
    return false;
  }
}