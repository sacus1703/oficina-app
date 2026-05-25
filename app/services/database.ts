import * as SQLite from "expo-sqlite";

// ============================================
// VERSÃO DO BANCO DE DADOS
// ============================================

const DB_VERSION = 3; // Versão atual do banco (incrementada para incluir recibos)

// Abrir (ou criar) o banco de dados
const db = SQLite.openDatabaseSync("oficina.db");

// ============================================
// FUNÇÕES AUXILIARES
// ============================================

// Obter versão atual do banco
async function getDatabaseVersion(): Promise<number> {
  try {
    const result = await db.getFirstAsync("PRAGMA user_version");
    return (result as any)?.user_version || 0;
  } catch (error) {
    console.error("Erro ao obter versão do banco:", error);
    return 0;
  }
}

// Definir versão do banco
async function setDatabaseVersion(version: number) {
  try {
    await db.execAsync(`PRAGMA user_version = ${version}`);
    console.log(`✅ Banco atualizado para versão ${version}`);
  } catch (error) {
    console.error("Erro ao definir versão:", error);
  }
}

// ============================================
// MIGRAÇÕES
// ============================================

async function runMigrations(currentVersion: number) {
  // Versão 1 - Criação inicial das tabelas
  if (currentVersion < 1) {
    console.log("📦 Executando migration para versão 1...");
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS clientes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT NOT NULL,
        telefone TEXT NOT NULL,
        telefoneRaw TEXT NOT NULL,
        dataCadastro DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      
      CREATE TABLE IF NOT EXISTS servicos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        clienteId INTEGER NOT NULL,
        equipamento TEXT NOT NULL,
        descricao TEXT NOT NULL,
        valorOrcamento REAL DEFAULT 0,
        valorPago REAL DEFAULT 0,
        status TEXT DEFAULT 'pendente',
        dataAbertura DATETIME DEFAULT CURRENT_TIMESTAMP,
        dataConclusao DATETIME,
        FOREIGN KEY (clienteId) REFERENCES clientes (id) ON DELETE CASCADE
      );
      
      CREATE TABLE IF NOT EXISTS despesas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        descricao TEXT NOT NULL,
        categoria TEXT NOT NULL,
        valor REAL NOT NULL,
        dataDespesa DATETIME DEFAULT CURRENT_TIMESTAMP,
        formaPagamento TEXT,
        fornecedor TEXT,
        observacoes TEXT,
        status TEXT DEFAULT 'pago'
      );
      
      CREATE INDEX IF NOT EXISTS idx_servicos_status ON servicos(status);
      CREATE INDEX IF NOT EXISTS idx_servicos_cliente ON servicos(clienteId);
      CREATE INDEX IF NOT EXISTS idx_clientes_nome ON clientes(nome);
      CREATE INDEX IF NOT EXISTS idx_despesas_data ON despesas(dataDespesa);
      CREATE INDEX IF NOT EXISTS idx_despesas_categoria ON despesas(categoria);
    `);
    await setDatabaseVersion(1);
  }

  // Versão 2 - Adiciona índices para otimização de queries de data
  if (currentVersion < 2) {
    console.log("📦 Executando migration para versão 2...");
    await db.execAsync(`
      CREATE INDEX IF NOT EXISTS idx_servicos_data_conclusao ON servicos(dataConclusao);
      CREATE INDEX IF NOT EXISTS idx_servicos_data_abertura ON servicos(dataAbertura);
      CREATE INDEX IF NOT EXISTS idx_despesas_data_despesa ON despesas(dataDespesa);
      CREATE INDEX IF NOT EXISTS idx_servicos_cliente_status ON servicos(clienteId, status);
      CREATE INDEX IF NOT EXISTS idx_servicos_status_data ON servicos(status, dataConclusao);
    `);
    await setDatabaseVersion(2);
  }

  // Versão 3 - Adiciona tabela de recibos
  if (currentVersion < 3) {
    console.log("📦 Executando migration para versão 3 (Recibos)...");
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
    await setDatabaseVersion(3);
  }

  // Adicione novas migrações aqui
  // if (currentVersion < 4) { ... }
  
  console.log(`✅ Migrações concluídas. Versão atual: ${DB_VERSION}`);
}

// ============================================
// INICIALIZAÇÃO DO BANCO DE DADOS
// ============================================

export async function initDatabase() {
  try {
    const currentVersion = await getDatabaseVersion();
    console.log(`📊 Versão atual do banco: ${currentVersion}`);
    
    if (currentVersion < DB_VERSION) {
      await runMigrations(currentVersion);
    } else {
      console.log("✅ Banco de dados já está na versão mais recente");
    }
    
    console.log("✅ Banco de dados inicializado com sucesso!");
  } catch (error) {
    console.error("Erro ao inicializar banco:", error);
    throw error;
  }
}

// ============================================
// CRUD - CLIENTES
// ============================================

export async function getClientes() {
  try {
    const result = await db.getAllAsync(
      "SELECT * FROM clientes ORDER BY dataCadastro DESC"
    );
    return result;
  } catch (error) {
    console.error("Erro ao buscar clientes:", error);
    return [];
  }
}

export async function getClienteById(id: number) {
  try {
    const result = await db.getFirstAsync(
      "SELECT * FROM clientes WHERE id = ?",
      id
    );
    return result;
  } catch (error) {
    console.error("Erro ao buscar cliente:", error);
    return null;
  }
}

export async function addCliente(
  nome: string,
  telefone: string,
  telefoneRaw: string
) {
  try {
    const result = await db.runAsync(
      "INSERT INTO clientes (nome, telefone, telefoneRaw) VALUES (?, ?, ?)",
      nome,
      telefone,
      telefoneRaw
    );
    console.log("✅ Cliente adicionado!");
    return result.lastInsertRowId;
  } catch (error) {
    console.error("Erro ao adicionar cliente:", error);
    return null;
  }
}

export async function removeCliente(id: number) {
  try {
    await db.runAsync("DELETE FROM clientes WHERE id = ?", id);
    console.log("✅ Cliente removido!");
    return true;
  } catch (error) {
    console.error("Erro ao remover cliente:", error);
    return false;
  }
}

export async function updateCliente(
  id: number,
  nome: string,
  telefone: string,
  telefoneRaw: string
) {
  try {
    await db.runAsync(
      "UPDATE clientes SET nome = ?, telefone = ?, telefoneRaw = ? WHERE id = ?",
      nome,
      telefone,
      telefoneRaw,
      id
    );
    console.log("✅ Cliente atualizado!");
    return true;
  } catch (error) {
    console.error("Erro ao atualizar cliente:", error);
    return false;
  }
}

export async function buscarClientes(termo: string) {
  try {
    const result = await db.getAllAsync(
      `SELECT * FROM clientes 
       WHERE nome LIKE ? OR telefone LIKE ? 
       ORDER BY nome ASC`,
      `%${termo}%`,
      `%${termo}%`
    );
    return result;
  } catch (error) {
    console.error("Erro ao buscar clientes:", error);
    return [];
  }
}

// ============================================
// CRUD - SERVIÇOS
// ============================================

export async function addServico(
  clienteId: number,
  equipamento: string,
  descricao: string,
  valorOrcamento: number
) {
  try {
    const result = await db.runAsync(
      "INSERT INTO servicos (clienteId, equipamento, descricao, valorOrcamento, status) VALUES (?, ?, ?, ?, ?)",
      clienteId,
      equipamento,
      descricao,
      valorOrcamento,
      "pendente"
    );
    console.log("✅ Serviço adicionado!");
    return result.lastInsertRowId;
  } catch (error) {
    console.error("Erro ao adicionar serviço:", error);
    return null;
  }
}

export async function getServicosByCliente(clienteId: number) {
  try {
    const result = await db.getAllAsync(
      "SELECT * FROM servicos WHERE clienteId = ? ORDER BY dataAbertura DESC",
      clienteId
    );
    return result;
  } catch (error) {
    console.error("Erro ao buscar serviços:", error);
    return [];
  }
}

export async function getServicoById(id: number) {
  try {
    const result = await db.getFirstAsync(
      "SELECT * FROM servicos WHERE id = ?",
      id
    );
    return result;
  } catch (error) {
    console.error("Erro ao buscar serviço:", error);
    return null;
  }
}

export async function updateServicoStatus(
  id: number,
  status: string,
  valorPago?: number
) {
  try {
    if (valorPago !== undefined) {
      await db.runAsync(
        "UPDATE servicos SET status = ?, valorPago = ?, dataConclusao = CURRENT_TIMESTAMP WHERE id = ?",
        status,
        valorPago,
        id
      );
    } else {
      await db.runAsync(
        "UPDATE servicos SET status = ? WHERE id = ?",
        status,
        id
      );
    }
    console.log("✅ Status atualizado!");
    return true;
  } catch (error) {
    console.error("Erro ao atualizar status:", error);
    return false;
  }
}

export async function updateServico(
  id: number,
  equipamento: string,
  descricao: string,
  valorOrcamento: number,
  status: string,
  valorPago?: number
) {
  try {
    if (valorPago !== undefined) {
      await db.runAsync(
        `UPDATE servicos 
         SET equipamento = ?, descricao = ?, valorOrcamento = ?, status = ?, valorPago = ?
         WHERE id = ?`,
        equipamento,
        descricao,
        valorOrcamento,
        status,
        valorPago,
        id
      );
    } else {
      await db.runAsync(
        `UPDATE servicos 
         SET equipamento = ?, descricao = ?, valorOrcamento = ?, status = ?
         WHERE id = ?`,
        equipamento,
        descricao,
        valorOrcamento,
        status,
        id
      );
    }
    console.log("✅ Serviço atualizado!");
    return true;
  } catch (error) {
    console.error("Erro ao atualizar serviço:", error);
    return false;
  }
}

export async function removeServico(id: number) {
  try {
    await db.runAsync("DELETE FROM servicos WHERE id = ?", id);
    console.log("✅ Serviço removido!");
    return true;
  } catch (error) {
    console.error("Erro ao remover serviço:", error);
    return false;
  }
}

// ============================================
// CRUD - DESPESAS
// ============================================

export async function addDespesa(
  descricao: string,
  categoria: string,
  valor: number,
  formaPagamento: string,
  fornecedor?: string,
  observacoes?: string,
  status: string = "pago"
) {
  try {
    const result = await db.runAsync(
      `INSERT INTO despesas (descricao, categoria, valor, formaPagamento, fornecedor, observacoes, status) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      descricao,
      categoria,
      valor,
      formaPagamento,
      fornecedor || "",
      observacoes || "",
      status
    );
    console.log("✅ Despesa adicionada!");
    return result.lastInsertRowId;
  } catch (error) {
    console.error("Erro ao adicionar despesa:", error);
    return null;
  }
}

export async function getDespesas() {
  try {
    const result = await db.getAllAsync(
      "SELECT * FROM despesas ORDER BY dataDespesa DESC"
    );
    return result;
  } catch (error) {
    console.error("Erro ao buscar despesas:", error);
    return [];
  }
}

export async function getDespesaById(id: number) {
  try {
    const result = await db.getFirstAsync(
      "SELECT * FROM despesas WHERE id = ?",
      id
    );
    return result;
  } catch (error) {
    console.error("Erro ao buscar despesa:", error);
    return null;
  }
}

export async function updateDespesa(
  id: number,
  descricao: string,
  categoria: string,
  valor: number,
  formaPagamento: string,
  fornecedor?: string,
  observacoes?: string,
  status?: string
) {
  try {
    await db.runAsync(
      `UPDATE despesas 
       SET descricao = ?, categoria = ?, valor = ?, formaPagamento = ?, 
           fornecedor = ?, observacoes = ?, status = ?
       WHERE id = ?`,
      descricao,
      categoria,
      valor,
      formaPagamento,
      fornecedor || "",
      observacoes || "",
      status || "pago",
      id
    );
    console.log("✅ Despesa atualizada!");
    return true;
  } catch (error) {
    console.error("Erro ao atualizar despesa:", error);
    return false;
  }
}

export async function removeDespesa(id: number) {
  try {
    await db.runAsync("DELETE FROM despesas WHERE id = ?", id);
    console.log("✅ Despesa removida!");
    return true;
  } catch (error) {
    console.error("Erro ao remover despesa:", error);
    return false;
  }
}

// ============================================
// CONSULTAS OTIMIZADAS (SEM LOOPS)
// ============================================

export async function getDespesasPorMes(mes: number, ano: number) {
  try {
    const mesStr = String(mes).padStart(2, "0");
    const anoStr = String(ano);

    const result = await db.getFirstAsync(
      `SELECT 
        COALESCE(SUM(valor), 0) as totalDespesas,
        COUNT(*) as quantidade
       FROM despesas 
       WHERE status = 'pago'
       AND strftime('%Y', dataDespesa) = ?
       AND strftime('%m', dataDespesa) = ?`,
      anoStr,
      mesStr
    );

    const data = result as any;
    return {
      totalDespesas: data?.totalDespesas || 0,
      quantidade: data?.quantidade || 0,
    };
  } catch (error) {
    console.error("Erro ao buscar despesas por mês:", error);
    return { totalDespesas: 0, quantidade: 0 };
  }
}

// ✅ OTIMIZADO: Query única para últimos 6 meses (sem loop!)
export async function getDespesasUltimos6Meses() {
  try {
    const result = await db.getAllAsync(`
      SELECT 
        CAST(strftime('%m', dataDespesa) AS INTEGER) as mes,
        CAST(strftime('%Y', dataDespesa) AS INTEGER) as ano,
        COALESCE(SUM(valor), 0) as totalDespesas,
        COUNT(*) as quantidade
      FROM despesas 
      WHERE status = 'pago'
        AND dataDespesa >= DATE('now', '-6 months')
      GROUP BY strftime('%Y-%m', dataDespesa)
      ORDER BY ano DESC, mes DESC
    `);
    
    return result;
  } catch (error) {
    console.error("Erro ao buscar despesas últimos meses:", error);
    return [];
  }
}

// ✅ OTIMIZADO: Query com GROUP BY categoria
export async function getDespesasPorCategoria(mes: number, ano: number) {
  try {
    const mesStr = String(mes).padStart(2, "0");
    const anoStr = String(ano);

    const result = await db.getAllAsync(
      `SELECT 
        categoria,
        COALESCE(SUM(valor), 0) as total
       FROM despesas 
       WHERE status = 'pago'
       AND strftime('%Y', dataDespesa) = ?
       AND strftime('%m', dataDespesa) = ?
       GROUP BY categoria
       ORDER BY total DESC`,
      anoStr,
      mesStr
    );

    return result;
  } catch (error) {
    console.error("Erro ao buscar despesas por categoria:", error);
    return [];
  }
}

// ============================================
// CONSULTAS ESPECIALIZADAS
// ============================================

export async function getServicosPendentes() {
  try {
    const result = await db.getAllAsync(
      `SELECT s.*, c.nome as clienteNome, c.telefone 
       FROM servicos s 
       JOIN clientes c ON s.clienteId = c.id 
       WHERE s.status IN ('pendente', 'andamento') 
       ORDER BY s.dataAbertura ASC`
    );
    return result;
  } catch (error) {
    console.error("Erro ao buscar pendentes:", error);
    return [];
  }
}

export async function getServicosByStatus(status: string) {
  try {
    const result = await db.getAllAsync(
      `SELECT s.*, c.nome as clienteNome, c.telefone 
       FROM servicos s 
       JOIN clientes c ON s.clienteId = c.id 
       WHERE s.status = ? 
       ORDER BY s.dataAbertura DESC`,
      status
    );
    return result;
  } catch (error) {
    console.error("Erro ao buscar serviços por status:", error);
    return [];
  }
}

export async function getServicosPagamentoPendente() {
  try {
    const result = await db.getAllAsync(
      `SELECT s.*, c.nome as clienteNome, c.telefone 
       FROM servicos s 
       JOIN clientes c ON s.clienteId = c.id 
       WHERE s.valorPago < s.valorOrcamento AND s.status != 'concluido'
       ORDER BY s.dataAbertura ASC`
    );
    return result;
  } catch (error) {
    console.error("Erro ao buscar pagamentos pendentes:", error);
    return [];
  }
}

export async function getClientesComPendencias() {
  try {
    const result = await db.getAllAsync(
      `SELECT DISTINCT c.*, 
        (SELECT COUNT(*) FROM servicos WHERE clienteId = c.id AND status IN ('pendente', 'andamento')) as servicosPendentes,
        (SELECT COUNT(*) FROM servicos WHERE clienteId = c.id AND valorPago < valorOrcamento AND status != 'concluido') as pagamentosPendentes
       FROM clientes c
       WHERE EXISTS (
         SELECT 1 FROM servicos 
         WHERE clienteId = c.id 
         AND (status IN ('pendente', 'andamento') OR (valorPago < valorOrcamento AND status != 'concluido'))
       )
       ORDER BY servicosPendentes DESC`
    );
    return result;
  } catch (error) {
    console.error("Erro ao buscar clientes com pendências:", error);
    return [];
  }
}

export async function getEstatisticasCliente(clienteId: number) {
  try {
    const result = await db.getFirstAsync(
      `SELECT 
        COUNT(*) as totalServicos,
        SUM(CASE WHEN status = 'pendente' THEN 1 ELSE 0 END) as servicosPendentes,
        SUM(CASE WHEN status = 'andamento' THEN 1 ELSE 0 END) as servicosAndamento,
        SUM(CASE WHEN status = 'concluido' THEN 1 ELSE 0 END) as servicosConcluidos,
        SUM(valorOrcamento) as totalOrcado,
        SUM(valorPago) as totalPago,
        SUM(CASE WHEN valorPago < valorOrcamento AND status != 'concluido' THEN (valorOrcamento - valorPago) ELSE 0 END) as totalPendente
       FROM servicos 
       WHERE clienteId = ?`,
      clienteId
    );

    const data = result as any;
    return {
      totalServicos: data?.totalServicos || 0,
      servicosPendentes: data?.servicosPendentes || 0,
      servicosAndamento: data?.servicosAndamento || 0,
      servicosConcluidos: data?.servicosConcluidos || 0,
      totalOrcado: data?.totalOrcado || 0,
      totalPago: data?.totalPago || 0,
      totalPendente: data?.totalPendente || 0,
    };
  } catch (error) {
    console.error("Erro ao buscar estatísticas:", error);
    return {
      totalServicos: 0,
      servicosPendentes: 0,
      servicosAndamento: 0,
      servicosConcluidos: 0,
      totalOrcado: 0,
      totalPago: 0,
      totalPendente: 0,
    };
  }
}

// ============================================
// ESTATÍSTICAS GERAIS
// ============================================

export async function getEstatisticasGerais() {
  try {
    const totalClientes = await db.getFirstAsync("SELECT COUNT(*) as count FROM clientes");
    const totalServicos = await db.getFirstAsync("SELECT COUNT(*) as count FROM servicos");
    const servicosPendentes = await db.getFirstAsync("SELECT COUNT(*) as count FROM servicos WHERE status IN ('pendente', 'andamento')");
    const faturamentoTotal = await db.getFirstAsync("SELECT SUM(valorPago) as total FROM servicos");

    const totalClientesData = totalClientes as any;
    const totalServicosData = totalServicos as any;
    const servicosPendentesData = servicosPendentes as any;
    const faturamentoTotalData = faturamentoTotal as any;

    return {
      totalClientes: totalClientesData?.count || 0,
      totalServicos: totalServicosData?.count || 0,
      servicosPendentes: servicosPendentesData?.count || 0,
      faturamentoTotal: faturamentoTotalData?.total || 0,
    };
  } catch (error) {
    console.error("Erro ao buscar estatísticas:", error);
    return {
      totalClientes: 0,
      totalServicos: 0,
      servicosPendentes: 0,
      faturamentoTotal: 0,
    };
  }
}

// ============================================
// FATURAMENTO (OTIMIZADO)
// ============================================

export async function getFaturamentoMensal(mes: number, ano: number) {
  try {
    const mesStr = String(mes).padStart(2, "0");
    const anoStr = String(ano);

    const result = await db.getFirstAsync(
      `SELECT 
        COALESCE(SUM(valorPago), 0) as totalFaturado,
        COUNT(*) as totalServicos,
        COALESCE(AVG(valorPago), 0) as ticketMedio
       FROM servicos 
       WHERE status IN ('concluido', 'entregue')
       AND strftime('%Y', dataConclusao) = ?
       AND strftime('%m', dataConclusao) = ?`,
      anoStr,
      mesStr
    );

    const data = result as any;
    return {
      totalFaturado: data?.totalFaturado || 0,
      totalServicos: data?.totalServicos || 0,
      ticketMedio: data?.ticketMedio || 0,
    };
  } catch (error) {
    console.error("Erro ao buscar faturamento mensal:", error);
    return {
      totalFaturado: 0,
      totalServicos: 0,
      ticketMedio: 0,
    };
  }
}

// ✅ OTIMIZADO: Query única para últimos 6 meses (sem loop!)
export async function getFaturamentoUltimos6Meses() {
  try {
    const result = await db.getAllAsync(`
      SELECT 
        CAST(strftime('%m', dataConclusao) AS INTEGER) as mes,
        CAST(strftime('%Y', dataConclusao) AS INTEGER) as ano,
        COALESCE(SUM(valorPago), 0) as totalFaturado,
        COUNT(*) as totalServicos,
        COALESCE(AVG(valorPago), 0) as ticketMedio
      FROM servicos 
      WHERE status IN ('concluido', 'entregue')
        AND dataConclusao >= DATE('now', '-6 months')
      GROUP BY strftime('%Y-%m', dataConclusao)
      ORDER BY ano DESC, mes DESC
    `);
    
    return result;
  } catch (error) {
    console.error("Erro ao buscar faturamento últimos meses:", error);
    return [];
  }
}

export async function getFaturamentoPorPeriodo(
  dataInicio: string,
  dataFim: string
) {
  try {
    const result = await db.getFirstAsync(
      `SELECT 
        COALESCE(SUM(valorPago), 0) as totalFaturado,
        COUNT(*) as totalServicos,
        COALESCE(AVG(valorPago), 0) as ticketMedio
       FROM servicos 
       WHERE status IN ('concluido', 'entregue')
       AND DATE(dataConclusao) BETWEEN ? AND ?`,
      dataInicio,
      dataFim
    );

    const data = result as any;
    return {
      totalFaturado: data?.totalFaturado || 0,
      totalServicos: data?.totalServicos || 0,
      ticketMedio: data?.ticketMedio || 0,
    };
  } catch (error) {
    console.error("Erro ao buscar faturamento por período:", error);
    return {
      totalFaturado: 0,
      totalServicos: 0,
      ticketMedio: 0,
    };
  }
}

// ============================================
// CRUD - RECIBOS (Integrado)
// ============================================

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

export async function salvarRecibo(recibo: {
  numero: number;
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
  configEmpresaJson: string;
}): Promise<number> {
  try {
    const result = await db.runAsync(
      `INSERT INTO recibos (
        numero, clienteId, clienteNome, clienteTelefone, clienteEmail,
        clienteDocumento, equipamento, descricao, valor, formaPagamento,
        observacoes, desconto, acrescimo, configEmpresaJson
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      recibo.numero,
      recibo.clienteId || null,
      recibo.clienteNome,
      recibo.clienteTelefone,
      recibo.clienteEmail,
      recibo.clienteDocumento || null,
      recibo.equipamento,
      recibo.descricao,
      recibo.valor,
      recibo.formaPagamento,
      recibo.observacoes || "",
      recibo.desconto || 0,
      recibo.acrescimo || 0,
      recibo.configEmpresaJson
    );
    console.log("✅ Recibo salvo com sucesso!");
    return result.lastInsertRowId;
  } catch (error) {
    console.error("Erro ao salvar recibo:", error);
    throw error;
  }
}

export async function getRecibos(): Promise<ReciboSalvo[]> {
  try {
    const result = await db.getAllAsync(
      "SELECT * FROM recibos ORDER BY dataEmissao DESC"
    );
    return result as ReciboSalvo[];
  } catch (error) {
    console.error("Erro ao buscar recibos:", error);
    return [];
  }
}

export async function getReciboById(id: number): Promise<ReciboSalvo | null> {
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

export async function getReciboByNumero(numero: number): Promise<ReciboSalvo | null> {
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

export async function getRecibosByCliente(clienteId: number): Promise<ReciboSalvo[]> {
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

export async function deleteRecibo(id: number): Promise<boolean> {
  try {
    await db.runAsync("DELETE FROM recibos WHERE id = ?", id);
    console.log("✅ Recibo removido!");
    return true;
  } catch (error) {
    console.error("Erro ao remover recibo:", error);
    return false;
  }
}

// ============================================
// BACKUP E UTILITÁRIOS
// ============================================

export function gerarCSV(clientes: any[]) {
  let csvContent = "ID,Nome,Telefone,Data Cadastro\n";

  clientes.forEach((cliente: any) => {
    csvContent += `${cliente.id},"${cliente.nome}","${cliente.telefone}","${cliente.dataCadastro}"\n`;
  });

  return csvContent;
}

export async function fazerBackupSimples() {
  try {
    const clientes = await getClientes();

    if (clientes.length === 0) {
      console.log("Nenhum cliente cadastrado para backup");
      return false;
    }

    console.log("\n" + "=".repeat(50));
    console.log("📦 BACKUP DA OFICINA - CLIENTES");
    console.log("=".repeat(50));
    console.log(`📅 Data: ${new Date().toLocaleString()}`);
    console.log(`📊 Total de clientes: ${clientes.length}\n`);

    clientes.forEach((c: any, i: number) => {
      console.log(`${i + 1}. ${c.nome}`);
      console.log(`   📞 Telefone: ${c.telefone}`);
      console.log(`   📅 Cadastro: ${c.dataCadastro}`);
      console.log("");
    });

    console.log("=".repeat(50));
    console.log("✅ Backup gerado com sucesso!");
    console.log("=".repeat(50) + "\n");

    return true;
  } catch (error) {
    console.error("Erro ao fazer backup:", error);
    return false;
  }
}

export async function exportarDadosCompletos() {
  try {
    const clientes = await getClientes();
    const servicosPendentes = await getServicosPendentes();
    const despesasRecentes = await getDespesas();
    const recibosRecentes = await getRecibos();

    console.log("\n" + "=".repeat(50));
    console.log("📊 RELATÓRIO COMPLETO DA OFICINA");
    console.log("=".repeat(50));
    console.log(`📅 Data: ${new Date().toLocaleString()}`);
    console.log(`👥 Total de clientes: ${clientes.length}`);
    console.log(`🔧 Serviços pendentes: ${servicosPendentes.length}`);
    console.log(`💰 Total de despesas: ${despesasRecentes.length}`);
    console.log(`📄 Total de recibos: ${recibosRecentes.length}`);

    if (servicosPendentes.length > 0) {
      console.log("\n📋 SERVIÇOS PENDENTES:");
      servicosPendentes.forEach((s: any, i: number) => {
        console.log(`${i + 1}. ${s.clienteNome} - ${s.equipamento}`);
        console.log(`   Status: ${s.status} | Valor: R$ ${s.valorOrcamento}`);
      });
    }

    if (despesasRecentes.length > 0) {
      console.log("\n📋 ÚLTIMAS DESPESAS:");
      despesasRecentes.slice(0, 5).forEach((d: any, i: number) => {
        console.log(`${i + 1}. ${d.descricao} - R$ ${d.valor}`);
        console.log(
          `   Categoria: ${d.categoria} | Data: ${new Date(d.dataDespesa).toLocaleDateString()}`
        );
      });
    }

    if (recibosRecentes.length > 0) {
      console.log("\n📋 ÚLTIMOS RECIBOS:");
      recibosRecentes.slice(0, 5).forEach((r: any, i: number) => {
        console.log(`${i + 1}. Recibo Nº ${r.numero} - ${r.clienteNome}`);
        console.log(`   Valor: R$ ${r.valor} | Data: ${new Date(r.dataEmissao).toLocaleDateString()}`);
      });
    }

    console.log("\n" + "=".repeat(50));
    return true;
  } catch (error) {
    console.error("Erro ao exportar:", error);
    return false;
  }
}

export async function limparBase() {
  try {
    await db.runAsync("DELETE FROM recibos");
    await db.runAsync("DELETE FROM servicos");
    await db.runAsync("DELETE FROM despesas");
    await db.runAsync("DELETE FROM clientes");
    console.log("✅ Base limpa!");
    return true;
  } catch (error) {
    console.error("Erro ao limpar base:", error);
    return false;
  }
}

export async function limparServicos() {
  try {
    await db.runAsync("DELETE FROM servicos");
    console.log("✅ Serviços limpos!");
    return true;
  } catch (error) {
    console.error("Erro ao limpar serviços:", error);
    return false;
  }
}

export async function limparDespesas() {
  try {
    await db.runAsync("DELETE FROM despesas");
    console.log("✅ Despesas limpas!");
    return true;
  } catch (error) {
    console.error("Erro ao limpar despesas:", error);
    return false;
  }
}

export async function limparRecibos() {
  try {
    await db.runAsync("DELETE FROM recibos");
    console.log("✅ Recibos limpos!");
    return true;
  } catch (error) {
    console.error("Erro ao limpar recibos:", error);
    return false;
  }
}