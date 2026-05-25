// app/consultar.tsx
import { StyleSheet, Text, View, TextInput, TouchableOpacity, FlatList, StatusBar, ScrollView, ActivityIndicator } from 'react-native';
import { useState, useEffect } from 'react';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getClientes, getServicosByCliente, getEstatisticasCliente } from './services/database';
import { formatMoney, formatNumber } from './utils/formatters';
import { openWhatsApp } from './utils/whatsapp';

type Cliente = {
  id: number;
  nome: string;
  telefone: string;
  telefoneRaw: string;
  dataCadastro: string;
};

type Servico = {
  id: number;
  clienteId: number;
  equipamento: string;
  descricao: string;
  valorOrcamento: number;
  valorPago: number;
  status: string;
  dataAbertura: string;
  dataConclusao: string | null;
};

type EstatisticasCliente = {
  totalServicos: number;
  servicosPendentes: number;
  servicosAndamento: number;
  servicosConcluidos: number;
  totalOrcado: number;
  totalPago: number;
  totalPendente: number;
};

export default function ConsultarScreen() {
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [busca, setBusca] = useState('');
  const [clienteSelecionado, setClienteSelecionado] = useState<Cliente | null>(null);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [estatisticas, setEstatisticas] = useState<EstatisticasCliente | null>(null);
  const [carregando, setCarregando] = useState(false);

  // Carregar todos os clientes
  useEffect(() => {
    carregarClientes();
  }, []);

  async function carregarClientes() {
    const dados = await getClientes();
    setClientes(dados as Cliente[]);
  }

  // Filtrar clientes pela busca
  const clientesFiltrados = clientes.filter(cliente =>
    cliente.nome.toLowerCase().includes(busca.toLowerCase()) ||
    cliente.telefone.includes(busca)
  );

  // Selecionar cliente e carregar seus serviços
  async function selecionarCliente(cliente: Cliente) {
    setClienteSelecionado(cliente);
    setCarregando(true);
    
    const servicosCliente = await getServicosByCliente(cliente.id);
    setServicos(servicosCliente as Servico[]);
    
    const stats = await getEstatisticasCliente(cliente.id);
    setEstatisticas(stats as EstatisticasCliente);
    
    setCarregando(false);
  }

  // Voltar para a lista
  function voltarLista() {
    setClienteSelecionado(null);
    setServicos([]);
    setEstatisticas(null);
    setBusca('');
  }

  // Renderizar status com estilo
  function renderStatus(status: string) {
    const statusMap: Record<string, { text: string; color: string; bg: string }> = {
      'pendente': { text: '⏳ Pendente', color: '#856404', bg: '#fff3cd' },
      'andamento': { text: '🔧 Em Andamento', color: '#0c5460', bg: '#d1ecf1' },
      'concluido': { text: '✅ Concluído', color: '#155724', bg: '#d4edda' },
      'entregue': { text: '📦 Entregue', color: '#383d41', bg: '#e2e3e5' }
    };
    const config = statusMap[status] || statusMap['pendente'];
    return (
      <View style={[styles.statusBadge, { backgroundColor: config.bg }]}>
        <Text style={[styles.statusText, { color: config.color }]}>{config.text}</Text>
      </View>
    );
  }

  // Formatar data
  function formatarData(data: string) {
    if (!data) return 'Data não disponível';
    try {
      return new Date(data).toLocaleDateString('pt-BR');
    } catch {
      return data;
    }
  }

  // Tela de detalhe do cliente
  if (clienteSelecionado) {
    const pendentes = servicos.filter(s => s.status === 'pendente');
    const emAndamento = servicos.filter(s => s.status === 'andamento');
    const totalPendente = estatisticas?.totalPendente || 0;

    if (carregando) {
      return (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007BFF" />
          <Text style={styles.loadingText}>Carregando dados...</Text>
        </View>
      );
    }

    return (
      <>
        <StatusBar barStyle="dark-content" backgroundColor="#f5f5f5" />
        <ScrollView style={styles.container}>
          
          {/* Botão de voltar */}
          <TouchableOpacity onPress={voltarLista} style={styles.botaoVoltar}>
            <Text style={styles.botaoVoltarTexto}>← Voltar para lista</Text>
          </TouchableOpacity>

          {/* Informações do cliente */}
          <View style={styles.clienteHeader}>
            <Text style={styles.clienteNome}>{clienteSelecionado.nome}</Text>
            <View style={styles.clienteTelefoneLinha}>
              <Text style={styles.clienteTelefone}>📞 {clienteSelecionado.telefone}</Text>
              <TouchableOpacity 
                style={styles.botaoWhatsapp}
                onPress={() => openWhatsApp(clienteSelecionado.telefoneRaw)}
              >
                <Ionicons name="logo-whatsapp" size={20} color="#25D366" />
                <Text style={styles.botaoWhatsappTexto}>WhatsApp</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.clienteDesde}>
              Cliente desde: {formatarData(clienteSelecionado.dataCadastro)}
            </Text>
          </View>

          {/* Cards de resumo */}
          <View style={styles.resumoContainer}>
            <View style={[styles.resumoCard, { backgroundColor: '#007BFF' }]}>
              <Text style={styles.resumoNumero}>{formatNumber(estatisticas?.totalServicos || 0)}</Text>
              <Text style={styles.resumoLabel}>Total de Serviços</Text>
            </View>
            <View style={[styles.resumoCard, { backgroundColor: '#28a745' }]}>
              <Text style={styles.resumoNumero}>{formatMoney(estatisticas?.totalPago || 0)}</Text>
              <Text style={styles.resumoLabel}>Total Gasto</Text>
            </View>
          </View>

          {/* Pendências */}
          {(pendentes.length > 0 || emAndamento.length > 0 || totalPendente > 0) && (
            <View style={styles.pendenciasContainer}>
              <Text style={styles.pendenciasTitulo}>⚠️ Pendências</Text>
              
              {pendentes.length > 0 && (
                <View style={styles.pendenciaItem}>
                  <Text style={styles.pendenciaIcone}>⏳</Text>
                  <Text style={styles.pendenciaTexto}>{formatNumber(pendentes.length)} serviço(s) pendente(s)</Text>
                </View>
              )}
              
              {emAndamento.length > 0 && (
                <View style={styles.pendenciaItem}>
                  <Text style={styles.pendenciaIcone}>🔧</Text>
                  <Text style={styles.pendenciaTexto}>{formatNumber(emAndamento.length)} serviço(s) em andamento</Text>
                </View>
              )}
              
              {totalPendente > 0 && (
                <View style={styles.pendenciaItem}>
                  <Text style={styles.pendenciaIcone}>💰</Text>
                  <Text style={styles.pendenciaTexto}>Valor pendente: {formatMoney(totalPendente)}</Text>
                </View>
              )}
            </View>
          )}

          {/* Lista de serviços */}
          <Text style={styles.servicosTitulo}>📋 Histórico de Serviços</Text>
          
          {servicos.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>Nenhum serviço encontrado</Text>
              <Text style={styles.emptySubtext}>Este cliente ainda não tem serviços cadastrados</Text>
            </View>
          ) : (
            servicos.map((servico) => (
              <View key={servico.id} style={styles.servicoCard}>
                <View style={styles.servicoHeader}>
                  {renderStatus(servico.status)}
                  <Text style={styles.servicoData}>
                    {formatarData(servico.dataAbertura)}
                  </Text>
                </View>
                <Text style={styles.servicoEquipamento}>{servico.equipamento}</Text>
                <Text style={styles.servicoDescricao} numberOfLines={2}>{servico.descricao}</Text>
                <View style={styles.servicoValores}>
                  <Text style={styles.valorOrcamento}>Orçamento: {formatMoney(servico.valorOrcamento)}</Text>
                  <Text style={styles.valorPago}>Pago: {formatMoney(servico.valorPago)}</Text>
                </View>
                {servico.valorPago < servico.valorOrcamento && servico.status !== 'concluido' && servico.status !== 'entregue' && (
                  <View style={styles.alertaPagamento}>
                    <Text style={styles.alertaTexto}>
                      ⚠️ Pagamento pendente: {formatMoney(servico.valorOrcamento - servico.valorPago)}
                    </Text>
                  </View>
                )}
                {servico.dataConclusao && (
                  <Text style={styles.dataConclusao}>
                    Concluído em: {formatarData(servico.dataConclusao)}
                  </Text>
                )}
              </View>
            ))
          )}
        </ScrollView>
      </>
    );
  }

  // Tela de busca de clientes
  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor="#f5f5f5" />
      <View style={styles.container}>
        
        {/* Botão de voltar */}
        <TouchableOpacity onPress={() => router.back()} style={styles.botaoVoltar}>
          <Text style={styles.botaoVoltarTexto}>← Voltar</Text>
        </TouchableOpacity>

        <Text style={styles.titulo}>Consultar Clientes</Text>

        {/* Campo de busca */}
        <View style={styles.buscaContainer}>
          <TextInput
            style={styles.buscaInput}
            placeholder="Buscar por nome ou telefone..."
            placeholderTextColor="#999"
            value={busca}
            onChangeText={setBusca}
          />
        </View>

        {/* Lista de clientes */}
        <FlatList
          data={clientesFiltrados}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => (
            <TouchableOpacity onPress={() => selecionarCliente(item)}>
              <View style={styles.clienteCard}>
                <View style={styles.clienteInfo}>
                  <Text style={styles.clienteNomeLista}>{item.nome}</Text>
                  <Text style={styles.clienteTelefoneLista}>📞 {item.telefone}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#ccc" />
              </View>
            </TouchableOpacity>
          )}
          ListEmptyComponent={() => (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>Nenhum cliente encontrado</Text>
              <Text style={styles.emptySubtext}>
                {busca ? 'Tente outro nome ou telefone' : 'Cadastre clientes para começar'}
              </Text>
            </View>
          )}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    padding: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  botaoVoltar: {
    marginBottom: 15,
    paddingVertical: 8,
    alignSelf: 'flex-start',
  },
  botaoVoltarTexto: {
    fontSize: 16,
    color: '#007BFF',
    fontWeight: 'bold',
  },
  titulo: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
    color: '#333',
  },
  buscaContainer: {
    marginBottom: 20,
  },
  buscaInput: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    padding: 12,
    fontSize: 16,
  },
  clienteCard: {
    backgroundColor: 'white',
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    elevation: 2,
  },
  clienteInfo: {
    flex: 1,
  },
  clienteNomeLista: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  clienteTelefoneLista: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  // Estilos da tela de detalhes
  clienteHeader: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 12,
    marginBottom: 20,
    alignItems: 'center',
  },
  clienteNome: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  clienteTelefoneLinha: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginBottom: 4,
  },
  clienteTelefone: {
    fontSize: 16,
    color: '#666',
  },
  botaoWhatsapp: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e9ecef',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    gap: 5,
  },
  botaoWhatsappTexto: {
    fontSize: 12,
    color: '#25D366',
    fontWeight: 'bold',
  },
  clienteDesde: {
    fontSize: 12,
    color: '#999',
  },
  resumoContainer: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  resumoCard: {
    flex: 1,
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  resumoNumero: {
    fontSize: 16,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 5,
  },
  resumoLabel: {
    fontSize: 11,
    color: 'white',
  },
  pendenciasContainer: {
    backgroundColor: '#fff3cd',
    padding: 15,
    borderRadius: 10,
    marginBottom: 20,
    borderLeftWidth: 4,
    borderLeftColor: '#ffc107',
  },
  pendenciasTitulo: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#856404',
    marginBottom: 10,
  },
  pendenciaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  pendenciaIcone: {
    fontSize: 20,
    marginRight: 10,
  },
  pendenciaTexto: {
    fontSize: 14,
    color: '#856404',
  },
  servicosTitulo: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  servicoCard: {
    backgroundColor: 'white',
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
  },
  servicoHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  statusText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  servicoData: {
    fontSize: 11,
    color: '#999',
  },
  servicoEquipamento: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  servicoDescricao: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  servicoValores: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 5,
  },
  valorOrcamento: {
    fontSize: 14,
    color: '#28a745',
    fontWeight: 'bold',
  },
  valorPago: {
    fontSize: 14,
    color: '#007BFF',
  },
  alertaPagamento: {
    backgroundColor: '#f8d7da',
    padding: 8,
    borderRadius: 5,
    marginTop: 8,
  },
  alertaTexto: {
    color: '#721c24',
    fontSize: 12,
  },
  dataConclusao: {
    fontSize: 11,
    color: '#999',
    marginTop: 8,
    textAlign: 'right',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 50,
  },
  emptyText: {
    fontSize: 18,
    color: '#999',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#bbb',
    textAlign: 'center',
  },
});