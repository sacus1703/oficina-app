import AsyncStorage from '@react-native-async-storage/async-storage';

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
  logo?: string; // Base64 da logo (opcional)
  mensagemRodape?: string; // Mensagem personalizada do rodapé
  garantiaMeses?: number; // Garantia em meses
};

export type DadosRecibo = {
  clienteNome: string;
  clienteTelefone: string;
  clienteEmail: string;
  clienteDocumento?: string; // CPF/CNPJ (opcional)
  equipamento: string;
  descricao: string;
  valor: number;
  formaPagamento: string;
  observacoes: string;
  desconto?: number; // Valor de desconto (opcional)
  acrescimo?: number; // Valor de acréscimo (opcional)
};

export type ReciboSalvo = {
  id: string;
  numero: number;
  dados: DadosRecibo;
  configEmpresa: ConfiguracaoEmpresa;
  data: string;
  valorFormatado: string;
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
// CHAVES DO STORAGE
// ============================================

const STORAGE_KEYS = {
  CONFIG_EMPRESA: '@recibo_config_empresa',
  ULTIMO_NUMERO: '@recibo_ultimo_numero',
  RECIBOS_SALVOS: '@recibo_recibos_salvos',
  HISTORICO_CONFIG: '@recibo_historico_config',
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
  mensagemRodape: 'Este recibo serve como comprovante de pagamento'
};

// ============================================
// CONFIGURAÇÕES DA EMPRESA
// ============================================

/**
 * Salvar configurações da empresa
 */
export async function salvarConfiguracaoEmpresa(config: ConfiguracaoEmpresa): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.CONFIG_EMPRESA, JSON.stringify(config));
    
    // Salvar no histórico
    await salvarHistoricoConfig(config);
  } catch (error) {
    console.error('Erro ao salvar configuração:', error);
    throw error;
  }
}

/**
 * Carregar configurações da empresa
 */
export async function carregarConfiguracaoEmpresa(): Promise<ConfiguracaoEmpresa> {
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEYS.CONFIG_EMPRESA);
    if (saved) {
      return JSON.parse(saved);
    }
    return CONFIG_PADRAO;
  } catch (error) {
    console.error('Erro ao carregar configuração:', error);
    return CONFIG_PADRAO;
  }
}

/**
 * Salvar histórico de configurações (últimas 5)
 */
async function salvarHistoricoConfig(config: ConfiguracaoEmpresa): Promise<void> {
  try {
    const historico = await carregarHistoricoConfig();
    
    // Adicionar nova configuração no início
    const novoHistorico = [config, ...historico.filter(h => 
      h.nomeOficina !== config.nomeOficina || 
      h.cnpj !== config.cnpj
    )];
    
    // Manter apenas as últimas 5
    const historicoLimitado = novoHistorico.slice(0, 5);
    
    await AsyncStorage.setItem(STORAGE_KEYS.HISTORICO_CONFIG, JSON.stringify(historicoLimitado));
  } catch (error) {
    console.error('Erro ao salvar histórico:', error);
  }
}

/**
 * Carregar histórico de configurações
 */
export async function carregarHistoricoConfig(): Promise<ConfiguracaoEmpresa[]> {
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEYS.HISTORICO_CONFIG);
    if (saved) {
      return JSON.parse(saved);
    }
    return [];
  } catch (error) {
    console.error('Erro ao carregar histórico:', error);
    return [];
  }
}

// ============================================
// NÚMERO DO RECIBO
// ============================================

/**
 * Obter próximo número de recibo
 */
export async function getProximoNumeroRecibo(): Promise<number> {
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEYS.ULTIMO_NUMERO);
    if (saved) {
      const ultimo = parseInt(saved);
      return ultimo + 1;
    }
    return 1;
  } catch (error) {
    console.error('Erro ao obter próximo número:', error);
    return 1;
  }
}

/**
 * Atualizar último número de recibo usado
 */
export async function atualizarUltimoNumeroRecibo(numero: number): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.ULTIMO_NUMERO, numero.toString());
  } catch (error) {
    console.error('Erro ao atualizar número:', error);
    throw error;
  }
}

/**
 * Resetar numeração dos recibos
 */
export async function resetarNumeracaoRecibo(): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.ULTIMO_NUMERO, '0');
  } catch (error) {
    console.error('Erro ao resetar numeração:', error);
    throw error;
  }
}

// ============================================
// SALVAR RECIBOS
// ============================================

/**
 * Salvar um recibo no histórico
 */
export async function salvarRecibo(recibo: ReciboSalvo): Promise<void> {
  try {
    const recibos = await carregarRecibosSalvos();
    recibos.unshift(recibo); // Adicionar no início
    await AsyncStorage.setItem(STORAGE_KEYS.RECIBOS_SALVOS, JSON.stringify(recibos));
  } catch (error) {
    console.error('Erro ao salvar recibo:', error);
    throw error;
  }
}

/**
 * Carregar todos os recibos salvos
 */
export async function carregarRecibosSalvos(): Promise<ReciboSalvo[]> {
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEYS.RECIBOS_SALVOS);
    if (saved) {
      return JSON.parse(saved);
    }
    return [];
  } catch (error) {
    console.error('Erro ao carregar recibos:', error);
    return [];
  }
}

/**
 * Buscar recibo por ID
 */
export async function buscarReciboPorId(id: string): Promise<ReciboSalvo | null> {
  try {
    const recibos = await carregarRecibosSalvos();
    return recibos.find(r => r.id === id) || null;
  } catch (error) {
    console.error('Erro ao buscar recibo:', error);
    return null;
  }
}

/**
 * Buscar recibos por período
 */
export async function buscarRecibosPorPeriodo(dataInicio: Date, dataFim: Date): Promise<ReciboSalvo[]> {
  try {
    const recibos = await carregarRecibosSalvos();
    return recibos.filter(r => {
      const dataRecibo = new Date(r.data);
      return dataRecibo >= dataInicio && dataRecibo <= dataFim;
    });
  } catch (error) {
    console.error('Erro ao buscar recibos por período:', error);
    return [];
  }
}

/**
 * Buscar recibos por cliente
 */
export async function buscarRecibosPorCliente(nome: string): Promise<ReciboSalvo[]> {
  try {
    const recibos = await carregarRecibosSalvos();
    return recibos.filter(r => 
      r.dados.clienteNome.toLowerCase().includes(nome.toLowerCase())
    );
  } catch (error) {
    console.error('Erro ao buscar recibos por cliente:', error);
    return [];
  }
}

/**
 * Remover um recibo
 */
export async function removerRecibo(id: string): Promise<boolean> {
  try {
    const recibos = await carregarRecibosSalvos();
    const nuevosRecibos = recibos.filter(r => r.id !== id);
    await AsyncStorage.setItem(STORAGE_KEYS.RECIBOS_SALVOS, JSON.stringify(nuevosRecibos));
    return true;
  } catch (error) {
    console.error('Erro ao remover recibo:', error);
    return false;
  }
}

/**
 * Limpar todos os recibos salvos
 */
export async function limparTodosRecibos(): Promise<boolean> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.RECIBOS_SALVOS, JSON.stringify([]));
    return true;
  } catch (error) {
    console.error('Erro ao limpar recibos:', error);
    return false;
  }
}

// ============================================
// ESTATÍSTICAS
// ============================================

/**
 * Obter estatísticas dos recibos
 */
export async function obterEstatisticasRecibos(): Promise<EstatisticaRecibos> {
  try {
    const recibos = await carregarRecibosSalvos();
    
    // Total de recibos e valor
    const totalRecibos = recibos.length;
    const totalValor = recibos.reduce((sum, r) => sum + r.dados.valor, 0);
    const mediaValor = totalRecibos > 0 ? totalValor / totalRecibos : 0;
    
    // Último recibo
    const ultimoRecibo = recibos.length > 0 ? recibos[0] : null;
    
    // Recibos por mês (últimos 6 meses)
    const meses: { [key: string]: { quantidade: number; valor: number } } = {};
    const hoje = new Date();
    
    for (let i = 5; i >= 0; i--) {
      const data = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
      const mesKey = `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}`;
      meses[mesKey] = { quantidade: 0, valor: 0 };
    }
    
    recibos.forEach(recibo => {
      const dataRecibo = new Date(recibo.data);
      const mesKey = `${dataRecibo.getFullYear()}-${String(dataRecibo.getMonth() + 1).padStart(2, '0')}`;
      if (meses[mesKey]) {
        meses[mesKey].quantidade++;
        meses[mesKey].valor += recibo.dados.valor;
      }
    });
    
    const recibosPorMes = Object.entries(meses).map(([mes, dados]) => ({
      mes,
      quantidade: dados.quantidade,
      valor: dados.valor
    }));
    
    // Estatísticas por forma de pagamento
    const pagamentos: { [key: string]: { quantidade: number; valor: number } } = {};
    recibos.forEach(recibo => {
      const forma = recibo.dados.formaPagamento;
      if (!pagamentos[forma]) {
        pagamentos[forma] = { quantidade: 0, valor: 0 };
      }
      pagamentos[forma].quantidade++;
      pagamentos[forma].valor += recibo.dados.valor;
    });
    
    const formasPagamento = Object.entries(pagamentos).map(([forma, dados]) => ({
      forma,
      quantidade: dados.quantidade,
      valor: dados.valor
    }));
    
    return {
      totalRecibos,
      totalValor,
      mediaValor,
      ultimoRecibo,
      recibosPorMes,
      formasPagamento
    };
  } catch (error) {
    console.error('Erro ao obter estatísticas:', error);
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

/**
 * Exportar todos os dados (backup)
 */
export async function exportarBackupRecibos(): Promise<string> {
  try {
    const config = await carregarConfiguracaoEmpresa();
    const recibos = await carregarRecibosSalvos();
    const ultimoNumero = await AsyncStorage.getItem(STORAGE_KEYS.ULTIMO_NUMERO);
    
    const backup = {
      dataExportacao: new Date().toISOString(),
      versao: '1.0',
      config,
      recibos,
      ultimoNumero: ultimoNumero ? parseInt(ultimoNumero) : 0
    };
    
    return JSON.stringify(backup, null, 2);
  } catch (error) {
    console.error('Erro ao exportar backup:', error);
    throw error;
  }
}

/**
 * Importar dados de backup
 */
export async function importarBackupRecibos(backupJson: string): Promise<boolean> {
  try {
    const backup = JSON.parse(backupJson);
    
    if (backup.config) {
      await salvarConfiguracaoEmpresa(backup.config);
    }
    
    if (backup.recibos) {
      await AsyncStorage.setItem(STORAGE_KEYS.RECIBOS_SALVOS, JSON.stringify(backup.recibos));
    }
    
    if (backup.ultimoNumero) {
      await AsyncStorage.setItem(STORAGE_KEYS.ULTIMO_NUMERO, backup.ultimoNumero.toString());
    }
    
    return true;
  } catch (error) {
    console.error('Erro ao importar backup:', error);
    return false;
  }
}

// ============================================
// UTILITÁRIOS
// ============================================

/**
 * Gerar ID único para recibo
 */
export function gerarIdRecibo(): string {
  return Date.now().toString() + '-' + Math.random().toString(36).substr(2, 9);
}

/**
 * Formatar valor para exibição no recibo salvo
 */
export function formatarValorRecibo(valor: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(valor);
}

/**
 * Validar se a configuração está completa
 */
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

/**
 * Limpar todos os dados do módulo de recibos
 */
export async function limparTodosDadosRecibos(): Promise<boolean> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEYS.CONFIG_EMPRESA);
    await AsyncStorage.removeItem(STORAGE_KEYS.ULTIMO_NUMERO);
    await AsyncStorage.removeItem(STORAGE_KEYS.RECIBOS_SALVOS);
    await AsyncStorage.removeItem(STORAGE_KEYS.HISTORICO_CONFIG);
    return true;
  } catch (error) {
    console.error('Erro ao limpar dados:', error);
    return false;
  }
}