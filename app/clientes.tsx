import { StyleSheet, Text, View, TextInput, TouchableOpacity, FlatList, StatusBar, Alert, RefreshControl } from 'react-native';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { 
  getClientes, 
  addCliente, 
  removeCliente, 
  updateCliente,
  limparBase,
  fazerBackupSimples,
  getEstatisticasCliente,
  getServicosByCliente
} from './services/database';
import { formatMoney, formatNumber } from './utils/formatters';
import { openWhatsApp } from './utils/whatsapp';

// Tipo para representar um cliente
type Cliente = {
  id: number;
  nome: string;
  telefone: string;
  telefoneRaw: string;
  dataCadastro: string;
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

type Servico = {
  id: number;
  equipamento: string;
  status: string;
  valorOrcamento: number;
  valorPago: number;
};

// Cache para dados
const cacheClientes = new Map<string, { data: Cliente[]; timestamp: number }>();
const CACHE_TTL = 30000; // 30 segundos

export default function ClientesScreen() {
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [telefoneRaw, setTelefoneRaw] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [clienteSelecionado, setClienteSelecionado] = useState<Cliente | null>(null);
  const [estatisticas, setEstatisticas] = useState<EstatisticasCliente | null>(null);
  const [servicosCliente, setServicosCliente] = useState<Servico[]>([]);
  const [modoDetalhe, setModoDetalhe] = useState(false);
  const [modoEdicao, setModoEdicao] = useState(false);
  const [nomeEdit, setNomeEdit] = useState('');
  const [telefoneEdit, setTelefoneEdit] = useState('');
  const [telefoneRawEdit, setTelefoneRawEdit] = useState('');

  // Carregar clientes do banco com cache
  const carregarClientes = useCallback(async (forceRefresh = false) => {
    if (!forceRefresh && cacheClientes.has('all')) {
      const cached = cacheClientes.get('all')!;
      if (Date.now() - cached.timestamp < CACHE_TTL) {
        setClientes(cached.data);
        return cached.data;
      }
    }

    const dados = await getClientes();
    const clientesData = dados as Cliente[];
    setClientes(clientesData);
    
    cacheClientes.set('all', { data: clientesData, timestamp: Date.now() });
    return clientesData;
  }, []);

  // Carregar estatísticas do cliente
  const carregarEstatisticas = useCallback(async (clienteId: number) => {
    const dados = await getEstatisticasCliente(clienteId);
    setEstatisticas(dados as EstatisticasCliente);
    
    const servicos = await getServicosByCliente(clienteId);
    setServicosCliente(servicos as Servico[]);
  }, []);

  // Função para formatar o telefone automaticamente
  const formatarTelefone = useCallback((texto: string) => {
    let numeros = texto.replace(/\D/g, '');
    if (numeros.length > 11) {
      numeros = numeros.slice(0, 11);
    }
    
    let telefoneFormatado = '';
    if (numeros.length === 0) {
      telefoneFormatado = '';
    } else if (numeros.length <= 2) {
      telefoneFormatado = `(${numeros}`;
    } else if (numeros.length <= 7) {
      telefoneFormatado = `(${numeros.slice(0, 2)}) ${numeros.slice(2)}`;
    } else if (numeros.length <= 11) {
      telefoneFormatado = `(${numeros.slice(0, 2)}) ${numeros.slice(2, 7)}-${numeros.slice(7)}`;
    }
    
    return { formatado: telefoneFormatado, raw: numeros };
  }, []);

  const handleTelefoneChange = useCallback((texto: string) => {
    const { formatado, raw } = formatarTelefone(texto);
    setTelefone(formatado);
    setTelefoneRaw(raw);
  }, [formatarTelefone]);

  const handleTelefoneEditChange = useCallback((texto: string) => {
    const { formatado, raw } = formatarTelefone(texto);
    setTelefoneEdit(formatado);
    setTelefoneRawEdit(raw);
  }, [formatarTelefone]);

  // Voltar para lista
  const voltarLista = useCallback(() => {
    setClienteSelecionado(null);
    setEstatisticas(null);
    setServicosCliente([]);
    setModoDetalhe(false);
    setModoEdicao(false);
  }, []);

  // Adicionar cliente com atualização otimista
  const adicionarCliente = useCallback(async () => {
    if (!nome.trim()) {
      Alert.alert('Atenção', 'Digite o nome do cliente!');
      return;
    }
    
    if (telefoneRaw.length < 10) {
      Alert.alert('Atenção', 'Telefone incompleto! Digite pelo menos 10 números.');
      return;
    }
    
    const newId = await addCliente(nome.trim(), telefone, telefoneRaw);
    if (newId) {
      const novoCliente: Cliente = {
        id: newId as number,
        nome: nome.trim(),
        telefone: telefone,
        telefoneRaw: telefoneRaw,
        dataCadastro: new Date().toISOString()
      };
      setClientes(prev => [novoCliente, ...prev]);
      
      setNome('');
      setTelefone('');
      setTelefoneRaw('');
      
      cacheClientes.delete('all');
      
      Alert.alert('Sucesso', 'Cliente adicionado com sucesso!');
    }
  }, [nome, telefone, telefoneRaw]);

  // Atualizar cliente
  const atualizarCliente = useCallback(async () => {
    if (!nomeEdit.trim()) {
      Alert.alert('Atenção', 'Digite o nome do cliente!');
      return;
    }
    
    if (telefoneRawEdit.length < 10) {
      Alert.alert('Atenção', 'Telefone incompleto! Digite pelo menos 10 números.');
      return;
    }
    
    const success = await updateCliente(
      clienteSelecionado!.id, 
      nomeEdit.trim(), 
      telefoneEdit, 
      telefoneRawEdit
    );
    
    if (success) {
      setClientes(prev => prev.map(c => 
        c.id === clienteSelecionado!.id 
          ? { ...c, nome: nomeEdit.trim(), telefone: telefoneEdit, telefoneRaw: telefoneRawEdit }
          : c
      ));
      
      setClienteSelecionado(prev => prev ? {
        ...prev,
        nome: nomeEdit.trim(),
        telefone: telefoneEdit,
        telefoneRaw: telefoneRawEdit
      } : null);
      
      cacheClientes.delete('all');
      
      setModoEdicao(false);
      Alert.alert('Sucesso', 'Cliente atualizado com sucesso!');
    } else {
      Alert.alert('Erro', 'Não foi possível atualizar o cliente');
    }
  }, [nomeEdit, telefoneEdit, telefoneRawEdit, clienteSelecionado]);

  // Remover cliente
  const removerCliente = useCallback((id: number, nomeCliente: string) => {
    Alert.alert(
      'Confirmar exclusão',
      `Deseja realmente remover o cliente ${nomeCliente}?\n\nATENÇÃO: Todos os serviços deste cliente também serão removidos!`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { 
          text: 'Remover', 
          style: 'destructive',
          onPress: async () => {
            const success = await removeCliente(id);
            if (success) {
              setClientes(prev => prev.filter(c => c.id !== id));
              cacheClientes.delete('all');
              if (modoDetalhe && clienteSelecionado?.id === id) {
                voltarLista();
              }
              Alert.alert('Sucesso', 'Cliente removido!');
            }
          }
        }
      ]
    );
  }, [clienteSelecionado, modoDetalhe, voltarLista]);

  // Refresh (pull-to-refresh)
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await carregarClientes(true);
    setRefreshing(false);
  }, [carregarClientes]);

  // Ver detalhes do cliente
  const verDetalhes = useCallback(async (cliente: Cliente) => {
    setClienteSelecionado(cliente);
    await carregarEstatisticas(cliente.id);
    setModoDetalhe(true);
  }, [carregarEstatisticas]);

  // Iniciar edição
  const iniciarEdicao = useCallback(() => {
    if (clienteSelecionado) {
      setNomeEdit(clienteSelecionado.nome);
      setTelefoneEdit(clienteSelecionado.telefone);
      setTelefoneRawEdit(clienteSelecionado.telefoneRaw);
      setModoEdicao(true);
    }
  }, [clienteSelecionado]);

  // Fazer backup
  const handleBackup = useCallback(async () => {
    if (clientes.length === 0) {
      Alert.alert('Aviso', 'Nenhum cliente cadastrado para fazer backup');
      return;
    }
    
    await fazerBackupSimples();
    Alert.alert(
      'Backup Realizado', 
      'Os dados foram exibidos no console do desenvolvedor.\n\nConecte o celular ao computador e abra o terminal para visualizar.'
    );
  }, [clientes.length]);

  // Limpar todos os clientes
  const handleLimparTodos = useCallback(() => {
    if (clientes.length === 0) {
      Alert.alert('Aviso', 'Não há clientes para limpar');
      return;
    }
    
    Alert.alert(
      '⚠️ PERIGO! ⚠️',
      `Isso vai apagar TODOS os ${clientes.length} clientes cadastrados.\n\nEssa ação NÃO pode ser desfeita!`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { 
          text: 'APAGAR TUDO', 
          style: 'destructive',
          onPress: async () => {
            await limparBase();
            setClientes([]);
            cacheClientes.clear();
            Alert.alert('Atenção', 'Todos os clientes foram removidos!');
          }
        }
      ]
    );
  }, [clientes.length]);

  // Navegar para adicionar serviço
  const adicionarServico = useCallback(() => {
    if (clienteSelecionado) {
      router.push(`/servicos?clienteId=${clienteSelecionado.id}`);
    }
  }, [clienteSelecionado]);

  // Ver todos os serviços do cliente
  const verTodosServicos = useCallback(() => {
    if (clienteSelecionado) {
      router.push(`/servicos?clienteId=${clienteSelecionado.id}`);
    }
  }, [clienteSelecionado]);

  // Renderizar badge de status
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

  // Efeito inicial
  useEffect(() => {
    carregarClientes();
  }, [carregarClientes]);

  const clientesMemorizados = useMemo(() => clientes, [clientes]);

  // Tela de detalhes do cliente
  if (modoDetalhe && clienteSelecionado) {
    if (modoEdicao) {
      return (
        <>
          <StatusBar barStyle="dark-content" backgroundColor="#f5f5f5" />
          <View style={styles.container}>
            <TouchableOpacity onPress={() => setModoEdicao(false)} style={styles.botaoVoltar}>
              <Text style={styles.botaoVoltarTexto}>← Cancelar edição</Text>
            </TouchableOpacity>
            <Text style={styles.titulo}>Editar Cliente</Text>
            <View style={styles.form}>
              <Text style={styles.label}>Nome *</Text>
              <TextInput
                style={styles.input}
                placeholder="Nome do cliente"
                placeholderTextColor="#999"
                value={nomeEdit}
                onChangeText={setNomeEdit}
                maxLength={50}
              />
              <Text style={styles.label}>Telefone *</Text>
              <TextInput
                style={styles.input}
                placeholder="(  ) 9 9999-9999"
                placeholderTextColor="#999"
                value={telefoneEdit}
                onChangeText={handleTelefoneEditChange}
                keyboardType="numeric"
                maxLength={15}
              />
              <TouchableOpacity style={styles.botaoAdicionar} onPress={atualizarCliente}>
                <Text style={styles.botaoTexto}>💾 Salvar Alterações</Text>
              </TouchableOpacity>
            </View>
          </View>
        </>
      );
    }

    return (
      <>
        <StatusBar barStyle="dark-content" backgroundColor="#f5f5f5" />
        <View style={styles.container}>
          <TouchableOpacity onPress={voltarLista} style={styles.botaoVoltar}>
            <Text style={styles.botaoVoltarTexto}>← Voltar para lista</Text>
          </TouchableOpacity>

          <View style={styles.detalheHeader}>
            <Text style={styles.detalheNome}>{clienteSelecionado.nome}</Text>
            <View style={styles.detalheLinhaTelefone}>
              <Text style={styles.detalheTelefone}>📞 {clienteSelecionado.telefone}</Text>
              <TouchableOpacity 
                style={styles.botaoWhatsappDetalhe}
                onPress={() => openWhatsApp(clienteSelecionado.telefoneRaw)}
              >
                <Ionicons name="logo-whatsapp" size={22} color="#25D366" />
                <Text style={styles.botaoWhatsappDetalheTexto}>WhatsApp</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.detalheData}>
              Cliente desde: {new Date(clienteSelecionado.dataCadastro).toLocaleDateString('pt-BR')}
            </Text>
          </View>

          <View style={styles.statsContainer}>
            <View style={[styles.statCard, { backgroundColor: '#007BFF' }]}>
              <Text style={styles.statNumero}>{formatNumber(estatisticas?.totalServicos || 0)}</Text>
              <Text style={styles.statLabel}>Total Serviços</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: '#ffc107' }]}>
              <Text style={styles.statNumero}>{formatNumber(estatisticas?.servicosPendentes || 0)}</Text>
              <Text style={styles.statLabel}>Pendentes</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: '#17a2b8' }]}>
              <Text style={styles.statNumero}>{formatNumber(estatisticas?.servicosAndamento || 0)}</Text>
              <Text style={styles.statLabel}>Andamento</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: '#28a745' }]}>
              <Text style={styles.statNumero}>{formatNumber(estatisticas?.servicosConcluidos || 0)}</Text>
              <Text style={styles.statLabel}>Concluídos</Text>
            </View>
          </View>

          <View style={styles.financeiroContainer}>
            <Text style={styles.financeiroTitulo}>💰 Financeiro</Text>
            <View style={styles.financeiroLinha}>
              <Text style={styles.financeiroLabel}>Total Orçado:</Text>
              <Text style={styles.financeiroValor}>{formatMoney(estatisticas?.totalOrcado || 0)}</Text>
            </View>
            <View style={styles.financeiroLinha}>
              <Text style={styles.financeiroLabel}>Total Pago:</Text>
              <Text style={[styles.financeiroValor, { color: '#28a745' }]}>{formatMoney(estatisticas?.totalPago || 0)}</Text>
            </View>
            <View style={styles.financeiroLinha}>
              <Text style={styles.financeiroLabel}>Total Pendente:</Text>
              <Text style={[styles.financeiroValor, { color: '#dc3545' }]}>
                {formatMoney(estatisticas?.totalPendente || 0)}
              </Text>
            </View>
          </View>

          {servicosCliente.length > 0 && (
            <View style={styles.ultimosServicosContainer}>
              <Text style={styles.ultimosServicosTitulo}>📋 Últimos Serviços</Text>
              {servicosCliente.slice(0, 3).map((servico) => (
                <View key={servico.id} style={styles.ultimoServicoItem}>
                  <View style={styles.ultimoServicoHeader}>
                    <Text style={styles.ultimoServicoEquipamento}>{servico.equipamento}</Text>
                    {renderStatusBadge(servico.status)}
                  </View>
                  <View style={styles.ultimoServicoValores}>
                    <Text style={styles.ultimoServicoValor}>{formatMoney(servico.valorOrcamento)}</Text>
                    {servico.valorPago > 0 && (
                      <Text style={styles.ultimoServicoPago}>Pago: {formatMoney(servico.valorPago)}</Text>
                    )}
                  </View>
                </View>
              ))}
              {servicosCliente.length > 3 && (
                <TouchableOpacity onPress={verTodosServicos}>
                  <Text style={styles.verMaisTexto}>Ver todos os {servicosCliente.length} serviços →</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          <View style={styles.detalheBotoes}>
            <TouchableOpacity style={styles.botaoEditar} onPress={iniciarEdicao}>
              <Text style={styles.botaoEditarTexto}>✏️ Editar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.botaoExcluir} onPress={() => removerCliente(clienteSelecionado.id, clienteSelecionado.nome)}>
              <Text style={styles.botaoExcluirTexto}>🗑️ Excluir</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.botaoServico} onPress={adicionarServico}>
            <Text style={styles.botaoServicoTexto}>+ Adicionar Serviço</Text>
          </TouchableOpacity>
        </View>
      </>
    );
  }

  // Tela principal (lista de clientes)
  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor="#f5f5f5" />
      <View style={styles.container}>
        
        <TouchableOpacity onPress={() => router.back()} style={styles.botaoVoltar}>
          <Text style={styles.botaoVoltarTexto}>← Voltar</Text>
        </TouchableOpacity>

        <Text style={styles.titulo}>Clientes</Text>

        <View style={styles.form}>
          <TextInput
            style={styles.input}
            placeholder="Nome do cliente"
            placeholderTextColor="#999"
            value={nome}
            onChangeText={setNome}
            maxLength={50}
          />
          <TextInput
            style={styles.input}
            placeholder="(  ) 9 9999-9999"
            placeholderTextColor="#999"
            value={telefone}
            onChangeText={handleTelefoneChange}
            keyboardType="numeric"
            maxLength={15}
          />
          <TouchableOpacity style={styles.botaoAdicionar} onPress={adicionarCliente}>
            <Text style={styles.botaoTexto}>+ Adicionar Cliente</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.botoesContainer}>
          <TouchableOpacity style={styles.botaoBackup} onPress={handleBackup}>
            <Text style={styles.botaoPequenoTexto}>💾 Backup (Console)</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.botaoLimpar} onPress={handleLimparTodos}>
            <Text style={styles.botaoPequenoTexto}>⚠️ Limpar Tudo</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.headerLista}>
          <Text style={styles.subtitulo}>Clientes Cadastrados</Text>
          <View style={styles.contador}>
            <Text style={styles.contadorTexto}>{formatNumber(clientesMemorizados.length)}</Text>
          </View>
        </View>

        <FlatList
          data={clientesMemorizados}
          keyExtractor={(item) => `cliente_${item.id}`}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <TouchableOpacity style={styles.cardContent} onPress={() => verDetalhes(item)}>
                <Text style={styles.nome}>{item.nome}</Text>
                <Text style={styles.telefone}>{item.telefone}</Text>
                <Text style={styles.data}>
                  📅 {new Date(item.dataCadastro).toLocaleDateString('pt-BR')}
                </Text>
              </TouchableOpacity>
              <View style={styles.cardAcoes}>
                <TouchableOpacity
                  style={styles.botaoWhatsapp}
                  onPress={() => openWhatsApp(item.telefoneRaw, `Olá ${item.nome}!`)}
                >
                  <Ionicons name="logo-whatsapp" size={24} color="#25D366" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.botaoRemover}
                  onPress={() => removerCliente(item.id, item.nome)}
                >
                  <Text style={styles.botaoRemoverTexto}>✗</Text>
                </TouchableOpacity>
                <Text style={styles.setaDetalhe}>›</Text>
              </View>
            </View>
          )}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 20 }}
          ListEmptyComponent={() => (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>Nenhum cliente cadastrado</Text>
              <Text style={styles.emptySubtext}>Adicione seu primeiro cliente!</Text>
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
  form: {
    backgroundColor: 'white',
    padding: 15,
    borderRadius: 12,
    marginBottom: 20,
    elevation: 3,
  },
  label: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#555',
    marginBottom: 8,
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
  botoesContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 20,
  },
  botaoBackup: {
    flex: 1,
    backgroundColor: '#6c757d',
    padding: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  botaoLimpar: {
    flex: 1,
    backgroundColor: '#dc3545',
    padding: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  botaoPequenoTexto: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 12,
  },
  headerLista: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
    marginTop: 5,
  },
  subtitulo: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#555',
  },
  contador: {
    backgroundColor: '#007BFF',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
  },
  contadorTexto: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
  card: {
    backgroundColor: 'white',
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    elevation: 2,
  },
  cardContent: {
    flex: 1,
  },
  nome: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  telefone: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  data: {
    fontSize: 11,
    color: '#999',
  },
  cardAcoes: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  botaoWhatsapp: {
    backgroundColor: '#e9ecef',
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  botaoRemover: {
    backgroundColor: '#dc3545',
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  botaoRemoverTexto: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  setaDetalhe: {
    fontSize: 24,
    color: '#ccc',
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
  },
  detalheHeader: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 12,
    marginBottom: 20,
    alignItems: 'center',
  },
  detalheNome: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  detalheLinhaTelefone: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginBottom: 4,
  },
  detalheTelefone: {
    fontSize: 16,
    color: '#666',
  },
  botaoWhatsappDetalhe: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e9ecef',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  botaoWhatsappDetalheTexto: {
    fontSize: 12,
    color: '#25D366',
    fontWeight: 'bold',
  },
  detalheData: {
    fontSize: 12,
    color: '#999',
  },
  statsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    minWidth: '22%',
    padding: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  statNumero: {
    fontSize: 16,
    fontWeight: 'bold',
    color: 'white',
  },
  statLabel: {
    fontSize: 10,
    color: 'white',
    marginTop: 4,
  },
  financeiroContainer: {
    backgroundColor: 'white',
    padding: 15,
    borderRadius: 12,
    marginBottom: 20,
  },
  financeiroTitulo: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
  },
  financeiroLinha: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  financeiroLabel: {
    fontSize: 14,
    color: '#666',
  },
  financeiroValor: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#333',
  },
  ultimosServicosContainer: {
    backgroundColor: 'white',
    padding: 15,
    borderRadius: 12,
    marginBottom: 20,
  },
  ultimosServicosTitulo: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
  },
  ultimoServicoItem: {
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    paddingBottom: 10,
    marginBottom: 10,
  },
  ultimoServicoHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  ultimoServicoEquipamento: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#333',
  },
  ultimoServicoValores: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  ultimoServicoValor: {
    fontSize: 13,
    color: '#28a745',
    fontWeight: 'bold',
  },
  ultimoServicoPago: {
    fontSize: 12,
    color: '#666',
  },
  verMaisTexto: {
    textAlign: 'center',
    color: '#007BFF',
    marginTop: 8,
    fontSize: 14,
  },
  detalheBotoes: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  botaoEditar: {
    flex: 1,
    backgroundColor: '#ffc107',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  botaoEditarTexto: {
    color: '#333',
    fontWeight: 'bold',
  },
  botaoExcluir: {
    flex: 1,
    backgroundColor: '#dc3545',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  botaoExcluirTexto: {
    color: 'white',
    fontWeight: 'bold',
  },
  botaoServico: {
    backgroundColor: '#28a745',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  botaoServicoTexto: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 10,
    fontWeight: 'bold',
  },
});