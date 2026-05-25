import { StyleSheet, Text, View, TextInput, TouchableOpacity, FlatList, StatusBar, Alert, ActivityIndicator, Modal, KeyboardAvoidingView, Platform, RefreshControl } from 'react-native';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { 
  getClientes,
  addServico, 
  getServicosByCliente,
  updateServicoStatus,
  getServicosPendentes,
  getServicosByStatus,
  removeServico
} from '../services/database';
import { formatMoney, formatMoneyInput, parseMoney } from '../utils/formatters';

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
  clienteNome?: string;
  equipamento: string;
  descricao: string;
  valorOrcamento: number;
  valorPago: number;
  status: string;
  dataAbertura: string;
  dataConclusao: string | null;
};

// Cache para dados
const cacheServicos = new Map<string, { data: Servico[]; timestamp: number }>();
const CACHE_TTL = 30000; // 30 segundos

// Função auxiliar para texto do status (fora do componente para evitar recriação)
const getStatusTexto = (status: string): string => {
  const statusMap: Record<string, string> = {
    'pendente': 'Pendente',
    'andamento': 'Em Andamento',
    'concluido': 'Concluído',
    'entregue': 'Entregue'
  };
  return statusMap[status] || status;
};

export default function ServicosScreen() {
  const params = useLocalSearchParams<{ clienteId?: string; clienteNome?: string }>();
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [clienteSelecionado, setClienteSelecionado] = useState<Cliente | null>(null);
  const [buscaCliente, setBuscaCliente] = useState('');
  const [modalClientesVisivel, setModalClientesVisivel] = useState(false);
  const [equipamento, setEquipamento] = useState('');
  const [descricao, setDescricao] = useState('');
  const [valorOrcamento, setValorOrcamento] = useState('');
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [abaAtiva, setAbaAtiva] = useState<'meus' | 'pendentes' | 'concluidos'>('meus');

  // Cache key atual
  const cacheKey = useMemo(() => {
    if (abaAtiva === 'meus' && clienteSelecionado) {
      return `meus_${clienteSelecionado.id}`;
    }
    return abaAtiva;
  }, [abaAtiva, clienteSelecionado]);

  // Carregar clientes (apenas uma vez)
  const carregarClientes = useCallback(async () => {
    const todosClientes = await getClientes();
    setClientes(todosClientes as Cliente[]);
  }, []);

  // Buscar dados com cache
  const buscarDados = useCallback(async (forceRefresh = false) => {
    // Verificar cache
    if (!forceRefresh && cacheServicos.has(cacheKey)) {
      const cached = cacheServicos.get(cacheKey)!;
      if (Date.now() - cached.timestamp < CACHE_TTL) {
        setServicos(cached.data);
        return cached.data;
      }
    }

    let dados: Servico[] = [];
    
    if (abaAtiva === 'meus' && clienteSelecionado) {
      const servicosCliente = await getServicosByCliente(clienteSelecionado.id);
      dados = servicosCliente as Servico[];
    } else if (abaAtiva === 'pendentes') {
      const pendentes = await getServicosPendentes();
      dados = pendentes as Servico[];
    } else if (abaAtiva === 'concluidos') {
      const concluidos = await getServicosByStatus('concluido');
      dados = concluidos as Servico[];
    }

    // Atualizar cache
    cacheServicos.set(cacheKey, { data: dados, timestamp: Date.now() });
    setServicos(dados);
    return dados;
  }, [clienteSelecionado, abaAtiva, cacheKey]);

  // Carregar dados completos
  const carregarDados = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    await carregarClientes();
    await buscarDados(forceRefresh);
    setLoading(false);
  }, [carregarClientes, buscarDados]);

  // Refresh (pull-to-refresh)
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await carregarDados(true);
    setRefreshing(false);
  }, [carregarDados]);

  // Efeito inicial e quando dependências mudam
  useEffect(() => {
    carregarDados();
  }, [clienteSelecionado, abaAtiva, carregarDados]);

  // Função para selecionar cliente
  const selecionarCliente = useCallback((cliente: Cliente) => {
    setClienteSelecionado(cliente);
    setBuscaCliente(`${cliente.nome} - ${cliente.telefone}`);
    setModalClientesVisivel(false);
  }, []);

  // Verificar parâmetro de navegação (clienteId)
  useEffect(() => {
    if (params.clienteId && clientes.length > 0) {
      const clienteIdNumber = parseInt(params.clienteId);
      const cliente = clientes.find(c => c.id === clienteIdNumber);
      if (cliente) {
        selecionarCliente(cliente);
      }
    }
  }, [params.clienteId, clientes, selecionarCliente]);

  const clientesFiltrados = useMemo(() => {
    return clientes.filter(cliente =>
      cliente.nome.toLowerCase().includes(buscaCliente.toLowerCase()) ||
      cliente.telefone.includes(buscaCliente)
    );
  }, [clientes, buscaCliente]);

  const limparCliente = useCallback(() => {
    setClienteSelecionado(null);
    setBuscaCliente('');
  }, []);

  const handleValorChange = useCallback((text: string) => {
    const formatted = formatMoneyInput(text);
    setValorOrcamento(formatted);
  }, []);

  const handleAddServico = useCallback(async () => {
    if (!clienteSelecionado) {
      Alert.alert('Atenção', 'Selecione um cliente!');
      return;
    }
    
    if (!equipamento.trim()) {
      Alert.alert('Atenção', 'Digite o equipamento!');
      return;
    }
    
    if (!descricao.trim()) {
      Alert.alert('Atenção', 'Digite a descrição do serviço!');
      return;
    }
    
    const valor = parseMoney(valorOrcamento);
    if (isNaN(valor) || valor <= 0) {
      Alert.alert('Atenção', 'Digite um valor válido!');
      return;
    }
    
    await addServico(clienteSelecionado.id, equipamento.trim(), descricao.trim(), valor);
    
    setEquipamento('');
    setDescricao('');
    setValorOrcamento('');
    
    // Forçar refresh do cache
    await carregarDados(true);
    Alert.alert('Sucesso', 'Serviço adicionado!');
  }, [clienteSelecionado, equipamento, descricao, valorOrcamento, carregarDados]);

  const handleUpdateStatus = useCallback(async (servicoId: number, novoStatus: string, valorPago?: number) => {
    await updateServicoStatus(servicoId, novoStatus, valorPago);
    await carregarDados(true);
    Alert.alert('Sucesso', `Status atualizado para ${getStatusTexto(novoStatus)}`);
  }, [carregarDados]);

  const handleRemoveServico = useCallback((servicoId: number, equipamentoNome: string) => {
    Alert.alert(
      'Confirmar exclusão',
      `Remover serviço: ${equipamentoNome}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { 
          text: 'Remover', 
          style: 'destructive',
          onPress: async () => {
            await removeServico(servicoId);
            await carregarDados(true);
            Alert.alert('Sucesso', 'Serviço removido!');
          }
        }
      ]
    );
  }, [carregarDados]);

  const solicitarValorPago = useCallback((servico: Servico) => {
    Alert.alert(
      'Concluir Serviço',
      `Serviço: ${servico.equipamento}\nValor orçado: ${formatMoney(servico.valorOrcamento)}\n\nDeseja concluir este serviço?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Concluir',
          onPress: () => {
            handleUpdateStatus(servico.id, 'concluido', servico.valorOrcamento);
          }
        }
      ]
    );
  }, [handleUpdateStatus]);

  const renderStatusBadge = useCallback((status: string) => {
    const statusConfig: Record<string, { text: string; color: string; bg: string }> = {
      'pendente': { text: '⏳ Pendente', color: '#856404', bg: '#fff3cd' },
      'andamento': { text: '🔧 Em Andamento', color: '#0c5460', bg: '#d1ecf1' },
      'concluido': { text: '✅ Concluído', color: '#155724', bg: '#d4edda' },
      'entregue': { text: '📦 Entregue', color: '#383d41', bg: '#e2e3e5' }
    };
    const config = statusConfig[status] || statusConfig['pendente'];
    return (
      <View style={[styles.statusBadge, { backgroundColor: config.bg }]}>
        <Text style={[styles.statusText, { color: config.color }]}>{config.text}</Text>
      </View>
    );
  }, []);

  const formatarData = useCallback((data: string) => {
    if (!data) return 'Data não disponível';
    try {
      return new Date(data).toLocaleDateString('pt-BR');
    } catch {
      return data;
    }
  }, []);

  // Componente de card de serviço
  const ServicoCard = useCallback(({ item }: { item: Servico }) => (
    <View style={styles.servicoCard}>
      <View style={styles.servicoHeader}>
        {renderStatusBadge(item.status)}
        <Text style={styles.servicoData}>
          {formatarData(item.dataAbertura)}
        </Text>
      </View>
      
      {(abaAtiva === 'pendentes' || abaAtiva === 'concluidos') && (
        <Text style={styles.clienteNome}>{item.clienteNome}</Text>
      )}
      
      <Text style={styles.servicoEquipamento}>{item.equipamento}</Text>
      <Text style={styles.servicoDescricao} numberOfLines={2}>{item.descricao}</Text>
      
      <View style={styles.servicoValores}>
        <Text style={styles.valorOrcamento}>{formatMoney(item.valorOrcamento)}</Text>
        <Text style={styles.valorPago}>Pago: {formatMoney(item.valorPago)}</Text>
      </View>

      {item.status === 'pendente' && (
        <View style={styles.botoesStatus}>
          <TouchableOpacity 
            style={[styles.botaoStatus, styles.botaoAndamento]}
            onPress={() => handleUpdateStatus(item.id, 'andamento')}
          >
            <Text style={styles.botaoStatusTexto}>Iniciar</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.botaoStatus, styles.botaoExcluir]}
            onPress={() => handleRemoveServico(item.id, item.equipamento)}
          >
            <Text style={styles.botaoStatusTexto}>Excluir</Text>
          </TouchableOpacity>
        </View>
      )}

      {item.status === 'andamento' && (
        <View style={styles.botoesStatus}>
          <TouchableOpacity 
            style={[styles.botaoStatus, styles.botaoConcluir]}
            onPress={() => solicitarValorPago(item)}
          >
            <Text style={styles.botaoStatusTexto}>Concluir</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.botaoStatus, styles.botaoExcluir]}
            onPress={() => handleRemoveServico(item.id, item.equipamento)}
          >
            <Text style={styles.botaoStatusTexto}>Excluir</Text>
          </TouchableOpacity>
        </View>
      )}

      {(item.status === 'concluido' || item.status === 'entregue') && (
        <View style={styles.botoesStatus}>
          {item.status === 'concluido' && (
            <TouchableOpacity 
              style={[styles.botaoStatus, styles.botaoEntregue]}
              onPress={() => handleUpdateStatus(item.id, 'entregue')}
            >
              <Text style={styles.botaoStatusTexto}>Entregar</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity 
            style={[styles.botaoStatus, styles.botaoExcluir]}
            onPress={() => handleRemoveServico(item.id, item.equipamento)}
          >
            <Text style={styles.botaoStatusTexto}>Excluir</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  ), [abaAtiva, renderStatusBadge, formatarData, handleUpdateStatus, handleRemoveServico, solicitarValorPago]);

  if (loading && !refreshing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007BFF" />
        <Text style={styles.loadingText}>Carregando...</Text>
      </View>
    );
  }

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor="#f5f5f5" />
      <View style={styles.container}>
        
        {/* Botão de voltar */}
        <TouchableOpacity onPress={() => router.back()} style={styles.botaoVoltar}>
          <Text style={styles.botaoVoltarTexto}>← Voltar</Text>
        </TouchableOpacity>

        <Text style={styles.titulo}>🔧 Serviços</Text>

        {/* Abas */}
        <View style={styles.abasContainer}>
          <TouchableOpacity 
            style={[styles.aba, abaAtiva === 'meus' && styles.abaAtiva]}
            onPress={() => {
              setAbaAtiva('meus');
              setClienteSelecionado(null);
              setBuscaCliente('');
            }}
          >
            <Text style={[styles.abaTexto, abaAtiva === 'meus' && styles.abaTextoAtiva]}>
              Meus Serviços
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.aba, abaAtiva === 'pendentes' && styles.abaAtiva]}
            onPress={() => setAbaAtiva('pendentes')}
          >
            <Text style={[styles.abaTexto, abaAtiva === 'pendentes' && styles.abaTextoAtiva]}>
              Pendentes
            </Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.aba, abaAtiva === 'concluidos' && styles.abaAtiva]}
            onPress={() => setAbaAtiva('concluidos')}
          >
            <Text style={[styles.abaTexto, abaAtiva === 'concluidos' && styles.abaTextoAtiva]}>
              Concluídos
            </Text>
          </TouchableOpacity>
        </View>

        {/* FlatList principal (sem ScrollView aninhada!) */}
        <FlatList
          data={servicos}
          keyExtractor={(item) => `servico_${item.id}`}
          renderItem={({ item }) => <ServicoCard item={item} />}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          ListHeaderComponent={
            abaAtiva === 'meus' ? (
              <KeyboardAvoidingView 
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
              >
                <View style={styles.form}>
                  <Text style={styles.formTitulo}>Novo Serviço</Text>
                  
                  <View style={styles.buscaClienteContainer}>
                    <Text style={styles.label}>Cliente:</Text>
                    <TouchableOpacity 
                      style={styles.buscaClienteButton}
                      onPress={() => setModalClientesVisivel(true)}
                    >
                      <TextInput
                        style={styles.buscaClienteInput}
                        placeholder="🔍 Buscar cliente por nome ou telefone..."
                        placeholderTextColor="#999"
                        value={buscaCliente}
                        onChangeText={setBuscaCliente}
                        onFocus={() => setModalClientesVisivel(true)}
                        editable={false}
                        pointerEvents="none"
                      />
                      {clienteSelecionado && (
                        <TouchableOpacity style={styles.limparCliente} onPress={limparCliente}>
                          <Text style={styles.limparClienteTexto}>✗</Text>
                        </TouchableOpacity>
                      )}
                    </TouchableOpacity>
                  </View>

                  <Modal
                    visible={modalClientesVisivel}
                    animationType="slide"
                    transparent={true}
                    onRequestClose={() => setModalClientesVisivel(false)}
                  >
                    <View style={styles.modalContainer}>
                      <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                          <Text style={styles.modalTitulo}>Selecionar Cliente</Text>
                          <TouchableOpacity onPress={() => setModalClientesVisivel(false)}>
                            <Text style={styles.modalFechar}>✗</Text>
                          </TouchableOpacity>
                        </View>
                        
                        <TextInput
                          style={styles.modalBusca}
                          placeholder="Buscar cliente..."
                          placeholderTextColor="#999"
                          value={buscaCliente}
                          onChangeText={setBuscaCliente}
                          autoFocus
                        />
                        
                        <FlatList
                          data={clientesFiltrados}
                          keyExtractor={(item) => `cliente_${item.id}`}
                          renderItem={({ item }) => (
                            <TouchableOpacity 
                              style={styles.modalClienteItem}
                              onPress={() => selecionarCliente(item)}
                            >
                              <Text style={styles.modalClienteNome}>{item.nome}</Text>
                              <Text style={styles.modalClienteTelefone}>{item.telefone}</Text>
                            </TouchableOpacity>
                          )}
                          ListEmptyComponent={() => (
                            <View style={styles.modalEmpty}>
                              <Text style={styles.modalEmptyText}>Nenhum cliente encontrado</Text>
                              <Text style={styles.modalEmptySubtext}>Cadastre um cliente primeiro</Text>
                            </View>
                          )}
                        />
                      </View>
                    </View>
                  </Modal>

                  {clienteSelecionado && (
                    <View style={styles.clienteInfoCard}>
                      <Text style={styles.clienteInfoNome}>{clienteSelecionado.nome}</Text>
                      <Text style={styles.clienteInfoTelefone}>📞 {clienteSelecionado.telefone}</Text>
                    </View>
                  )}

                  <TextInput
                    style={styles.input}
                    placeholder="Equipamento"
                    placeholderTextColor="#999"
                    value={equipamento}
                    onChangeText={setEquipamento}
                  />
                  
                  <TextInput
                    style={[styles.input, styles.textArea]}
                    placeholder="Observações do serviço"
                    placeholderTextColor="#999"
                    value={descricao}
                    onChangeText={setDescricao}
                    multiline
                    numberOfLines={3}
                    textAlignVertical="top"
                  />
                  
                  <TextInput
                    style={styles.input}
                    placeholder="Valor do orçamento (R$)"
                    placeholderTextColor="#999"
                    value={valorOrcamento}
                    onChangeText={handleValorChange}
                    keyboardType="numeric"
                  />
                  
                  <TouchableOpacity style={styles.botaoAdicionar} onPress={handleAddServico}>
                    <Text style={styles.botaoTexto}>+ Adicionar Serviço</Text>
                  </TouchableOpacity>
                </View>
              </KeyboardAvoidingView>
            ) : null
          }
          ListEmptyComponent={() => (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>Nenhum serviço encontrado</Text>
              <Text style={styles.emptySubtext}>
                {abaAtiva === 'meus' 
                  ? 'Selecione um cliente e adicione um serviço' 
                  : abaAtiva === 'pendentes'
                  ? 'Não há serviços pendentes'
                  : 'Não há serviços concluídos'}
              </Text>
            </View>
          )}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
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
    marginBottom: 10,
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
  abasContainer: {
    flexDirection: 'row',
    marginBottom: 15,
    backgroundColor: '#e9ecef',
    borderRadius: 10,
    padding: 4,
  },
  aba: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  abaAtiva: {
    backgroundColor: 'white',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  abaTexto: {
    fontSize: 12,
    color: '#666',
  },
  abaTextoAtiva: {
    color: '#007BFF',
    fontWeight: 'bold',
  },
  form: {
    backgroundColor: 'white',
    padding: 15,
    borderRadius: 12,
    marginBottom: 15,
  },
  formTitulo: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
    color: '#333',
  },
  label: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#555',
    marginBottom: 8,
  },
  buscaClienteContainer: {
    marginBottom: 15,
  },
  buscaClienteButton: {
    position: 'relative',
  },
  buscaClienteInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#fff',
    color: '#333',
  },
  limparCliente: {
    position: 'absolute',
    right: 10,
    top: 10,
    backgroundColor: '#dc3545',
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  limparClienteTexto: {
    color: 'white',
    fontSize: 14,
    fontWeight: 'bold',
  },
  clienteInfoCard: {
    backgroundColor: '#e8f4fd',
    padding: 12,
    borderRadius: 8,
    marginBottom: 15,
    borderLeftWidth: 4,
    borderLeftColor: '#007BFF',
  },
  clienteInfoNome: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#007BFF',
  },
  clienteInfoTelefone: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    marginBottom: 10,
    fontSize: 16,
    backgroundColor: '#fff',
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  botaoAdicionar: {
    backgroundColor: '#28a745',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  botaoTexto: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
  listContent: {
    paddingBottom: 20,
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
    fontSize: 12,
    fontWeight: 'bold',
  },
  servicoData: {
    fontSize: 12,
    color: '#999',
  },
  clienteNome: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#007BFF',
    marginBottom: 8,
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
    marginBottom: 10,
  },
  valorOrcamento: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#28a745',
  },
  valorPago: {
    fontSize: 14,
    color: '#666',
  },
  botoesStatus: {
    flexDirection: 'row',
    gap: 10,
  },
  botaoStatus: {
    flex: 1,
    padding: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  botaoAndamento: {
    backgroundColor: '#17a2b8',
  },
  botaoConcluir: {
    backgroundColor: '#28a745',
  },
  botaoEntregue: {
    backgroundColor: '#6c757d',
  },
  botaoExcluir: {
    backgroundColor: '#dc3545',
  },
  botaoStatusTexto: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 12,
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
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: 'white',
    borderRadius: 20,
    width: '90%',
    maxHeight: '80%',
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  modalTitulo: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  modalFechar: {
    fontSize: 24,
    color: '#999',
    padding: 5,
  },
  modalBusca: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    margin: 15,
    fontSize: 16,
  },
  modalClienteItem: {
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  modalClienteNome: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  modalClienteTelefone: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  modalEmpty: {
    padding: 40,
    alignItems: 'center',
  },
  modalEmptyText: {
    fontSize: 16,
    color: '#999',
  },
  modalEmptySubtext: {
    fontSize: 14,
    color: '#bbb',
    marginTop: 8,
  },
});