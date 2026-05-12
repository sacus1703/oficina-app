import * as SQLite from 'expo-sqlite';

// Abrir (ou criar) o banco de dados
const db = SQLite.openDatabaseSync('oficina.db');

// ============================================
// INICIALIZAÇÃO DO BANCO DE DADOS
// ============================================

export function initDatabase() {
  try {
    db.execAsync(`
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
    console.log('✅ Banco de dados inicializado!');
  } catch (error) {
    console.error('Erro ao criar tabelas:', error);
  }
}

// ============================================
// CRUD - CLIENTES
// ============================================

// Buscar todos os clientes
export async function getClientes() {
  try {
    const result = await db.getAllAsync('SELECT * FROM clientes ORDER BY dataCadastro DESC');
    return result;
  } catch (error) {
    console.error('Erro ao buscar clientes:', error);
    return [];
  }
}

// Buscar cliente por ID
export async function getClienteById(id: number) {
  try {
    const result = await db.getFirstAsync('SELECT * FROM clientes WHERE id = ?', id);
    return result;
  } catch (error) {
    console.error('Erro ao buscar cliente:', error);
    return null;
  }
}

// Adicionar cliente
export async function addCliente(nome: string, telefone: string, telefoneRaw: string) {
  try {
    const result = await db.runAsync(
      'INSERT INTO clientes (nome, telefone, telefoneRaw) VALUES (?, ?, ?)',
      nome,
      telefone,
      telefoneRaw
    );
    console.log('✅ Cliente adicionado!');
    return result.lastInsertRowId;
  } catch (error) {
    console.error('Erro ao adicionar cliente:', error);
    return null;
  }
}

// Remover cliente (e todos os serviços associados - por causa do ON DELETE CASCADE)
export async function removeCliente(id: number) {
  try {
    await db.runAsync('DELETE FROM clientes WHERE id = ?', id);
    console.log('✅ Cliente removido!');
    return true;
  } catch (error) {
    console.error('Erro ao remover cliente:', error);
    return false;
  }
}

// Atualizar cliente
export async function updateCliente(id: number, nome: string, telefone: string, telefoneRaw: string) {
  try {
    await db.runAsync(
      'UPDATE clientes SET nome = ?, telefone = ?, telefoneRaw = ? WHERE id = ?',
      nome,
      telefone,
      telefoneRaw,
      id
    );
    console.log('✅ Cliente atualizado!');
    return true;
  } catch (error) {
    console.error('Erro ao atualizar cliente:', error);
    return false;
  }
}

// Buscar clientes por nome ou telefone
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
    console.error('Erro ao buscar clientes:', error);
    return [];
  }
}

// ============================================
// CRUD - SERVIÇOS
// ============================================

// Adicionar serviço
export async function addServico(
  clienteId: number, 
  equipamento: string, 
  descricao: string, 
  valorOrcamento: number
) {
  try {
    const result = await db.runAsync(
      'INSERT INTO servicos (clienteId, equipamento, descricao, valorOrcamento, status) VALUES (?, ?, ?, ?, ?)',
      clienteId,
      equipamento,
      descricao,
      valorOrcamento,
      'pendente'
    );
    console.log('✅ Serviço adicionado!');
    return result.lastInsertRowId;
  } catch (error) {
    console.error('Erro ao adicionar serviço:', error);
    return null;
  }
}

// Buscar serviços por cliente
export async function getServicosByCliente(clienteId: number) {
  try {
    const result = await db.getAllAsync(
      'SELECT * FROM servicos WHERE clienteId = ? ORDER BY dataAbertura DESC',
      clienteId
    );
    return result;
  } catch (error) {
    console.error('Erro ao buscar serviços:', error);
    return [];
  }
}

// Buscar serviço por ID
export async function getServicoById(id: number) {
  try {
    const result = await db.getFirstAsync('SELECT * FROM servicos WHERE id = ?', id);
    return result;
  } catch (error) {
    console.error('Erro ao buscar serviço:', error);
    return null;
  }
}

// Atualizar status do serviço
export async function updateServicoStatus(id: number, status: string, valorPago?: number) {
  try {
    if (valorPago !== undefined) {
      await db.runAsync(
        'UPDATE servicos SET status = ?, valorPago = ?, dataConclusao = CURRENT_TIMESTAMP WHERE id = ?',
        status,
        valorPago,
        id
      );
    } else {
      await db.runAsync(
        'UPDATE servicos SET status = ? WHERE id = ?',
        status,
        id
      );
    }
    console.log('✅ Status atualizado!');
    return true;
  } catch (error) {
    console.error('Erro ao atualizar status:', error);
    return false;
  }
}

// Atualizar serviço completo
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
    console.log('✅ Serviço atualizado!');
    return true;
  } catch (error) {
    console.error('Erro ao atualizar serviço:', error);
    return false;
  }
}

// Remover serviço
export async function removeServico(id: number) {
  try {
    await db.runAsync('DELETE FROM servicos WHERE id = ?', id);
    console.log('✅ Serviço removido!');
    return true;
  } catch (error) {
    console.error('Erro ao remover serviço:', error);
    return false;
  }
}

// ============================================
// CRUD - DESPESAS
// ============================================

// Adicionar despesa
export async function addDespesa(
  descricao: string,
  categoria: string,
  valor: number,
  formaPagamento: string,
  fornecedor?: string,
  observacoes?: string,
  status: string = 'pago'
) {
  try {
    const result = await db.runAsync(
      `INSERT INTO despesas (descricao, categoria, valor, formaPagamento, fornecedor, observacoes, status) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      descricao,
      categoria,
      valor,
      formaPagamento,
      fornecedor || '',
      observacoes || '',
      status
    );
    console.log('✅ Despesa adicionada!');
    return result.lastInsertRowId;
  } catch (error) {
    console.error('Erro ao adicionar despesa:', error);
    return null;
  }
}

// Buscar todas as despesas
export async function getDespesas() {
  try {
    const result = await db.getAllAsync('SELECT * FROM despesas ORDER BY dataDespesa DESC');
    return result;
  } catch (error) {
    console.error('Erro ao buscar despesas:', error);
    return [];
  }
}

// Buscar despesa por ID
export async function getDespesaById(id: number) {
  try {
    const result = await db.getFirstAsync('SELECT * FROM despesas WHERE id = ?', id);
    return result;
  } catch (error) {
    console.error('Erro ao buscar despesa:', error);
    return null;
  }
}

// Atualizar despesa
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
      fornecedor || '',
      observacoes || '',
      status || 'pago',
      id
    );
    console.log('✅ Despesa atualizada!');
    return true;
  } catch (error) {
    console.error('Erro ao atualizar despesa:', error);
    return false;
  }
}

// Remover despesa
export async function removeDespesa(id: number) {
  try {
    await db.runAsync('DELETE FROM despesas WHERE id = ?', id);
    console.log('✅ Despesa removida!');
    return true;
  } catch (error) {
    console.error('Erro ao remover despesa:', error);
    return false;
  }
}

// Buscar despesas por mês e ano
export async function getDespesasPorMes(mes: number, ano: number) {
  try {
    const mesStr = String(mes).padStart(2, '0');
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
      quantidade: data?.quantidade || 0
    };
  } catch (error) {
    console.error('Erro ao buscar despesas por mês:', error);
    return { totalDespesas: 0, quantidade: 0 };
  }
}

// Buscar despesas dos últimos 6 meses
export async function getDespesasUltimos6Meses() {
  try {
    const resultado = [];
    const hoje = new Date();
    
    for (let i = 5; i >= 0; i--) {
      const data = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
      const mes = data.getMonth() + 1;
      const ano = data.getFullYear();
      
      const despesas = await getDespesasPorMes(mes, ano);
      
      resultado.push({
        mes: mes,
        ano: ano,
        totalDespesas: despesas.totalDespesas,
        quantidade: despesas.quantidade
      });
    }
    
    return resultado;
  } catch (error) {
    console.error('Erro ao buscar despesas últimos meses:', error);
    return [];
  }
}

// Buscar total de despesas por categoria no mês
export async function getDespesasPorCategoria(mes: number, ano: number) {
  try {
    const mesStr = String(mes).padStart(2, '0');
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
    console.error('Erro ao buscar despesas por categoria:', error);
    return [];
  }
}

// ============================================
// CONSULTAS ESPECIALIZADAS
// ============================================

// Buscar todos os serviços pendentes (geral)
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
    console.error('Erro ao buscar pendentes:', error);
    return [];
  }
}

// Buscar serviços por status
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
    console.error('Erro ao buscar serviços por status:', error);
    return [];
  }
}

// Buscar serviços com pagamento pendente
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
    console.error('Erro ao buscar pagamentos pendentes:', error);
    return [];
  }
}

// Buscar cliente com pendências (serviços abertos ou pagamentos pendentes)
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
    console.error('Erro ao buscar clientes com pendências:', error);
    return [];
  }
}

// Estatísticas do cliente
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
      totalPendente: data?.totalPendente || 0
    };
  } catch (error) {
    console.error('Erro ao buscar estatísticas:', error);
    return {
      totalServicos: 0,
      servicosPendentes: 0,
      servicosAndamento: 0,
      servicosConcluidos: 0,
      totalOrcado: 0,
      totalPago: 0,
      totalPendente: 0
    };
  }
}

// ============================================
// ESTATÍSTICAS GERAIS
// ============================================

// Obter estatísticas gerais
export async function getEstatisticasGerais() {
  try {
    const totalClientes = await db.getFirstAsync('SELECT COUNT(*) as count FROM clientes');
    const totalServicos = await db.getFirstAsync('SELECT COUNT(*) as count FROM servicos');
    const servicosPendentes = await db.getFirstAsync(
      "SELECT COUNT(*) as count FROM servicos WHERE status IN ('pendente', 'andamento')"
    );
    const faturamentoTotal = await db.getFirstAsync('SELECT SUM(valorPago) as total FROM servicos');
    
    const totalClientesData = totalClientes as any;
    const totalServicosData = totalServicos as any;
    const servicosPendentesData = servicosPendentes as any;
    const faturamentoTotalData = faturamentoTotal as any;
    
    return {
      totalClientes: totalClientesData?.count || 0,
      totalServicos: totalServicosData?.count || 0,
      servicosPendentes: servicosPendentesData?.count || 0,
      faturamentoTotal: faturamentoTotalData?.total || 0
    };
  } catch (error) {
    console.error('Erro ao buscar estatísticas:', error);
    return {
      totalClientes: 0,
      totalServicos: 0,
      servicosPendentes: 0,
      faturamentoTotal: 0
    };
  }
}

// ============================================
// FATURAMENTO (com integração de despesas)
// ============================================

// Buscar faturamento por mês e ano
export async function getFaturamentoMensal(mes: number, ano: number) {
  try {
    const mesStr = String(mes).padStart(2, '0');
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
      ticketMedio: data?.ticketMedio || 0
    };
  } catch (error) {
    console.error('Erro ao buscar faturamento mensal:', error);
    return {
      totalFaturado: 0,
      totalServicos: 0,
      ticketMedio: 0
    };
  }
}

// Buscar faturamento dos últimos 6 meses para gráfico
export async function getFaturamentoUltimos6Meses() {
  try {
    const resultado = [];
    const hoje = new Date();
    
    for (let i = 5; i >= 0; i--) {
      const data = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
      const mes = data.getMonth() + 1;
      const ano = data.getFullYear();
      
      const faturamento = await getFaturamentoMensal(mes, ano);
      
      resultado.push({
        mes: mes,
        ano: ano,
        totalFaturado: faturamento.totalFaturado,
        totalServicos: faturamento.totalServicos
      });
    }
    
    return resultado;
  } catch (error) {
    console.error('Erro ao buscar faturamento últimos meses:', error);
    return [];
  }
}

// Buscar faturamento por período
export async function getFaturamentoPorPeriodo(dataInicio: string, dataFim: string) {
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
      ticketMedio: data?.ticketMedio || 0
    };
  } catch (error) {
    console.error('Erro ao buscar faturamento por período:', error);
    return {
      totalFaturado: 0,
      totalServicos: 0,
      ticketMedio: 0
    };
  }
}

// ============================================
// BACKUP E UTILITÁRIOS
// ============================================

// Gerar dados em formato CSV (texto puro)
export function gerarCSV(clientes: any[]) {
  let csvContent = 'ID,Nome,Telefone,Data Cadastro\n';
  
  clientes.forEach((cliente: any) => {
    csvContent += `${cliente.id},"${cliente.nome}","${cliente.telefone}","${cliente.dataCadastro}"\n`;
  });
  
  return csvContent;
}

// Fazer backup simples (mostra no console)
export async function fazerBackupSimples() {
  try {
    const clientes = await getClientes();
    
    if (clientes.length === 0) {
      console.log('Nenhum cliente cadastrado para backup');
      return false;
    }
    
    console.log('\n' + '='.repeat(50));
    console.log('📦 BACKUP DA OFICINA - CLIENTES');
    console.log('='.repeat(50));
    console.log(`📅 Data: ${new Date().toLocaleString()}`);
    console.log(`📊 Total de clientes: ${clientes.length}\n`);
    
    clientes.forEach((c: any, i: number) => {
      console.log(`${i + 1}. ${c.nome}`);
      console.log(`   📞 Telefone: ${c.telefone}`);
      console.log(`   📅 Cadastro: ${c.dataCadastro}`);
      console.log('');
    });
    
    console.log('='.repeat(50));
    console.log('✅ Backup gerado com sucesso!');
    console.log('='.repeat(50) + '\n');
    
    return true;
  } catch (error) {
    console.error('Erro ao fazer backup:', error);
    return false;
  }
}

// Exportar todos os dados (clientes + serviços)
export async function exportarDadosCompletos() {
  try {
    const clientes = await getClientes();
    const servicosPendentes = await getServicosPendentes();
    const despesasRecentes = await getDespesas();
    
    console.log('\n' + '='.repeat(50));
    console.log('📊 RELATÓRIO COMPLETO DA OFICINA');
    console.log('='.repeat(50));
    console.log(`📅 Data: ${new Date().toLocaleString()}`);
    console.log(`👥 Total de clientes: ${clientes.length}`);
    console.log(`🔧 Serviços pendentes: ${servicosPendentes.length}`);
    console.log(`💰 Total de despesas: ${despesasRecentes.length}`);
    
    if (servicosPendentes.length > 0) {
      console.log('\n📋 SERVIÇOS PENDENTES:');
      servicosPendentes.forEach((s: any, i: number) => {
        console.log(`${i + 1}. ${s.clienteNome} - ${s.equipamento}`);
        console.log(`   Status: ${s.status} | Valor: R$ ${s.valorOrcamento}`);
      });
    }
    
    if (despesasRecentes.length > 0) {
      console.log('\n📋 ÚLTIMAS DESPESAS:');
      despesasRecentes.slice(0, 5).forEach((d: any, i: number) => {
        console.log(`${i + 1}. ${d.descricao} - R$ ${d.valor}`);
        console.log(`   Categoria: ${d.categoria} | Data: ${new Date(d.dataDespesa).toLocaleDateString()}`);
      });
    }
    
    console.log('\n' + '='.repeat(50));
    return true;
  } catch (error) {
    console.error('Erro ao exportar:', error);
    return false;
  }
}

// Limpar todos os dados (cuidado!)
export async function limparBase() {
  try {
    await db.runAsync('DELETE FROM servicos');
    await db.runAsync('DELETE FROM despesas');
    await db.runAsync('DELETE FROM clientes');
    console.log('✅ Base limpa!');
    return true;
  } catch (error) {
    console.error('Erro ao limpar base:', error);
    return false;
  }
}

// Limpenar apenas serviços
export async function limparServicos() {
  try {
    await db.runAsync('DELETE FROM servicos');
    console.log('✅ Serviços limpos!');
    return true;
  } catch (error) {
    console.error('Erro ao limpar serviços:', error);
    return false;
  }
}

// Limpar apenas despesas
export async function limparDespesas() {
  try {
    await db.runAsync('DELETE FROM despesas');
    console.log('✅ Despesas limpas!');
    return true;
  } catch (error) {
    console.error('Erro ao limpar despesas:', error);
    return false;
  }
}