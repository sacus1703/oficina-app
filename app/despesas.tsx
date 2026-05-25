import { StyleSheet, Text, View, TextInput, TouchableOpacity, StatusBar, Alert, ActivityIndicator, Modal, ScrollView, KeyboardAvoidingView, Platform, RefreshControl } from 'react-native';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { router } from 'expo-router';
import DateTimePicker from '@react-native-community/datetimepicker';
import { 
  addDespesa,
  getDespesas,
  getDespesasUltimos6Meses,
  updateDespesa,
  removeDespesa
} from './services/database';
import { formatMoney, formatMoneyInput, parseMoney } from './utils/formatters';

// ============================================
// TIPOS
// ============================================

type Despesa = {
  id: number;
  descricao: string;
  categoria: string;
  valor: number;
  dataDespesa: string;
  formaPagamento: string;
  fornecedor: string;
  observacoes: string;
  status: string;
};

type EstatisticasMes = {
  totalDespesas: number;
  totalValor: number;
  quantidade: number;
  mediaDiaria: number;
};

type HistoricoItem = {
  mes: number;
  ano: number;
  nomeMes: string;
  totalValor: number;
  quantidade: number;
};

// ============================================
// CATEGORIAS E FORMAS DE PAGAMENTO
// ============================================

const CATEGORIAS = [
  '🔧 Manutenção',
  '🛒 Material/Peças',
  '⚡ Energia',
  '💧 Água',
  '📱 Internet/Telefone',
  '💰 Impostos',
  '👨‍🔧 Salários',
  '🚗 Combustível',
  '📦 Aluguel',
  '📋 Escritório',
  '🔨 Ferramentas',
  '📚 Treinamento',
  '🎨 Marketing',
  '🚨 Emergência',
  '📡 Software',
  '🔒 Seguros',
  '📦 Transporte',
  '🍽️ Alimentação',
  '🧹 Limpeza',
  '📝 Outros'
];

const FORMAS_PAGAMENTO = ['Dinheiro', 'PIX', 'Cartão de Débito', 'Cartão de Crédito', 'Transferência Bancária', 'Boleto'];
const STATUS = ['pago', 'pendente'];
const MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

// ============================================
// TELA PRINCIPAL
// ============================================

export default function DespesasScreen() {
  const [despesasFiltradas, setDespesasFiltradas] = useState<Despesa[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [abaAtiva, setAbaAtiva] = useState<'atual' | 'historico'>('atual');
  
  // Estado para mês/ano selecionado
  const [mesSelecionado, setMesSelecionado] = useState<number>(new Date().getMonth() + 1);
  const [anoSelecionado, setAnoSelecionado] = useState<number>(new Date().getFullYear());
  const [estatisticas, setEstatisticas] = useState<EstatisticasMes>({
    totalDespesas: 0,
    totalValor: 0,
    quantidade: 0,
    mediaDiaria: 0
  });
  const [historico, setHistorico] = useState<HistoricoItem[]>([]);
  
  // Estado do formulário
  const [descricao, setDescricao] = useState('');
  const [categoria, setCategoria] = useState(CATEGORIAS[0]);
  const [valor, setValor] = useState('');
  const [formaPagamento, setFormaPagamento] = useState(FORMAS_PAGAMENTO[0]);
  const [fornecedor, setFornecedor] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [status, setStatus] = useState(STATUS[0]);
  const [dataDespesa, setDataDespesa] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  
  // Estado dos modais
  const [modalCategoriaVisivel, setModalCategoriaVisivel] = useState(false);
  const [modalPagamentoVisivel, setModalPagamentoVisivel] = useState(false);
  const [modalStatusVisivel, setModalStatusVisivel] = useState(false);
  const [modalMesVisivel, setModalMesVisivel] = useState(false);
  const [modalAnoVisivel, setModalAnoVisivel] = useState(false);
  
  // Estado da despesa em edição
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [modalExcluirVisivel, setModalExcluirVisivel] = useState(false);
  const [despesaParaExcluir, setDespesaParaExcluir] = useState<Despesa | null>(null);

  // Anos disponíveis (dinâmicos)
  const anos = useMemo(() => {
    const anoAtual = new Date().getFullYear();
    return Array.from({ length: 10 }, (_, i) => (anoAtual - 5 + i).toString());
  }, []);

  // Calcular estatísticas do mês
  const calcularEstatisticasMes = useCallback((dados: Despesa[], mes: number, ano: number) => {
    const despesasDoMes = dados.filter(d => {
      const data = new Date(d.dataDespesa);
      return data.getMonth() + 1 === mes && data.getFullYear() === ano;
    });
    
    const totalValor = despesasDoMes.reduce((sum, d) => sum + d.valor, 0);
    const diasNoMes = new Date(ano, mes, 0).getDate();
    
    setEstatisticas({
      totalDespesas: totalValor,
      totalValor: totalValor,
      quantidade: despesasDoMes.length,
      mediaDiaria: totalValor / diasNoMes
    });
    
    setDespesasFiltradas(despesasDoMes);
  }, []);

  // Carregar histórico
  const carregarHistorico = useCallback(async () => {
    const dados = await getDespesasUltimos6Meses();
    const historicoArray: HistoricoItem[] = dados.map((item: any) => ({
      mes: item.mes,
      ano: item.ano,
      nomeMes: MESES[item.mes - 1],
      totalValor: item.totalDespesas,
      quantidade: item.quantidade
    }));
    setHistorico(historicoArray);
  }, []);

  // Carregar dados
  const carregarDados = useCallback(async () => {
    setLoading(true);
    const dados = await getDespesas();
    calcularEstatisticasMes(dados as Despesa[], mesSelecionado, anoSelecionado);
    await carregarHistorico();
    setLoading(false);
  }, [mesSelecionado, anoSelecionado, calcularEstatisticasMes, carregarHistorico]);

  // Carregar apenas quando mês/ano mudar
  useEffect(() => {
    carregarDados();
  }, [mesSelecionado, anoSelecionado, carregarDados]);

  // Refresh (pull-to-refresh)
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await carregarDados();
    setRefreshing(false);
  }, [carregarDados]);

  // Formatar valor
  const handleValorChange = useCallback((text: string) => {
    const formatted = formatMoneyInput(text);
    setValor(formatted);
  }, []);

  // Formatar data para exibição
  const formatarData = useCallback((data: Date) => {
    return data.toLocaleDateString('pt-BR');
  }, []);

  // Limpar formulário
  const limparFormulario = useCallback(() => {
    setDescricao('');
    setCategoria(CATEGORIAS[0]);
    setValor('');
    setFormaPagamento(FORMAS_PAGAMENTO[0]);
    setFornecedor('');
    setObservacoes('');
    setStatus(STATUS[0]);
    setDataDespesa(new Date());
    setEditandoId(null);
  }, []);

  // Adicionar ou atualizar despesa
  const salvarDespesa = useCallback(async () => {
    if (!descricao.trim()) {
      Alert.alert('Atenção', 'Digite a descrição da despesa!');
      return;
    }
    
    const valorNumerico = parseMoney(valor);
    if (isNaN(valorNumerico) || valorNumerico <= 0) {
      Alert.alert('Atenção', 'Digite um valor válido!');
      return;
    }
    
    if (editandoId) {
      // Atualizar despesa existente
      const success = await updateDespesa(
        editandoId,
        descricao.trim(),
        categoria,
        valorNumerico,
        formaPagamento,
        fornecedor.trim(),
        observacoes.trim(),
        status
      );
      
      if (success) {
        await carregarDados();
        limparFormulario();
        Alert.alert('Sucesso', 'Despesa atualizada!');
      } else {
        Alert.alert('Erro', 'Não foi possível atualizar a despesa');
      }
    } else {
      // Adicionar nova despesa
      const newId = await addDespesa(
        descricao.trim(),
        categoria,
        valorNumerico,
        formaPagamento,
        fornecedor.trim(),
        observacoes.trim(),
        status
      );
      
      if (newId) {
        await carregarDados();
        limparFormulario();
        Alert.alert('Sucesso', 'Despesa adicionada!');
      } else {
        Alert.alert('Erro', 'Não foi possível adicionar a despesa');
      }
    }
  }, [descricao, categoria, valor, formaPagamento, fornecedor, observacoes, status, editandoId, , carregarDados, limparFormulario]);

  // Editar despesa
  const editarDespesa = useCallback((despesa: Despesa) => {
    setDescricao(despesa.descricao);
    setCategoria(despesa.categoria);
    setValor(formatMoney(despesa.valor));
    setFormaPagamento(despesa.formaPagamento);
    setFornecedor(despesa.fornecedor);
    setObservacoes(despesa.observacoes);
    setStatus(despesa.status);
    setDataDespesa(new Date(despesa.dataDespesa));
    setEditandoId(despesa.id);
    setAbaAtiva('atual');
  }, []);

  // Alternar status (Pago/Pendente)
  const alternarStatus = useCallback(async (despesa: Despesa) => {
    const novoStatus = despesa.status === 'pago' ? 'pendente' : 'pago';
    const success = await updateDespesa(
      despesa.id,
      despesa.descricao,
      despesa.categoria,
      despesa.valor,
      despesa.formaPagamento,
      despesa.fornecedor,
      despesa.observacoes,
      novoStatus
    );
    
    if (success) {
      await carregarDados();
    }
  }, [carregarDados]);

  // Confirmar exclusão
  const confirmarExclusao = useCallback((despesa: Despesa) => {
    setDespesaParaExcluir(despesa);
    setModalExcluirVisivel(true);
  }, []);

  // Excluir despesa
  const excluirDespesa = useCallback(async () => {
    if (despesaParaExcluir) {
      const success = await removeDespesa(despesaParaExcluir.id);
      if (success) {
        await carregarDados();
        setModalExcluirVisivel(false);
        setDespesaParaExcluir(null);
        Alert.alert('Sucesso', 'Despesa removida!');
      }
    }
  }, [despesaParaExcluir, carregarDados]);

  // Renderizar badge de status
  const renderStatusBadge = useCallback((status: string, size: 'small' | 'large' = 'small') => {
    const config = status === 'pago' 
      ? { text: '✅ Pago', color: '#155724', bg: '#d4edda' }
      : { text: '⏳ Pendente', color: '#856404', bg: '#fff3cd' };
    
    return (
      <View style={[styles.statusBadge, { backgroundColor: config.bg }, size === 'large' && styles.statusBadgeLarge]}>
        <Text style={[styles.statusText, { color: config.color }, size === 'large' && styles.statusTextLarge]}>
          {config.text}
        </Text>
      </View>
    );
  }, []);

  const getNomeMes = useCallback((mes: number): string => {
    return MESES[mes - 1];
  }, []);

  const selecionarMes = useCallback((mes: number) => {
    setMesSelecionado(mes);
    setModalMesVisivel(false);
  }, []);

  const selecionarAno = useCallback((ano: number) => {
    setAnoSelecionado(ano);
    setModalAnoVisivel(false);
  }, []);

  const onDateChange = useCallback((event: any, selectedDate?: Date) => {
    setShowDatePicker(false);
    if (selectedDate) {
      setDataDespesa(selectedDate);
    }
  }, []);

  if (loading && !refreshing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#dc3545" />
        <Text style={styles.loadingText}>Carregando despesas...</Text>
      </View>
    );
  }

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor="#f5f5f5" />
      <KeyboardAvoidingView 
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
      >
        <View style={styles.container}>
          
          {/* Botão de voltar */}
          <TouchableOpacity onPress={() => router.back()} style={styles.botaoVoltar}>
            <Text style={styles.botaoVoltarTexto}>← Voltar</Text>
          </TouchableOpacity>

          <Text style={styles.titulo}>💰 Despesas</Text>

          {/* Abas */}
          <View style={styles.abasContainer}>
            <TouchableOpacity 
              style={[styles.aba, abaAtiva === 'atual' && styles.abaAtiva]}
              onPress={() => setAbaAtiva('atual')}
            >
              <Text style={[styles.abaTexto, abaAtiva === 'atual' && styles.abaTextoAtiva]}>
                📊 Mês Atual
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.aba, abaAtiva === 'historico' && styles.abaAtiva]}
              onPress={() => setAbaAtiva('historico')}
            >
              <Text style={[styles.abaTexto, abaAtiva === 'historico' && styles.abaTextoAtiva]}>
                📅 Histórico
              </Text>
            </TouchableOpacity>
          </View>

          {/* Conteúdo da Aba Atual */}
          {abaAtiva === 'atual' && (
            <ScrollView 
              style={styles.scrollArea}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
              }
            >
              {/* Seletor de Mês/Ano */}
              <View style={styles.seletorContainer}>
                <TouchableOpacity style={styles.seletorBotao} onPress={() => setModalMesVisivel(true)}>
                  <Text style={styles.seletorLabel}>Mês</Text>
                  <Text style={styles.seletorValor}>{getNomeMes(mesSelecionado)}</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.seletorBotao} onPress={() => setModalAnoVisivel(true)}>
                  <Text style={styles.seletorLabel}>Ano</Text>
                  <Text style={styles.seletorValor}>{anoSelecionado}</Text>
                </TouchableOpacity>
              </View>

              {/* Cards de Estatísticas */}
              <View style={styles.statsContainer}>
                <View style={[styles.statCard, { backgroundColor: '#dc3545' }]}>
                  <Text style={styles.statNumero}>{formatMoney(estatisticas.totalValor)}</Text>
                  <Text style={styles.statLabel}>Total Despesas</Text>
                </View>
                <View style={[styles.statCard, { backgroundColor: '#ffc107' }]}>
                  <Text style={styles.statNumero}>{formatMoney(estatisticas.mediaDiaria)}</Text>
                  <Text style={styles.statLabel}>Média/Dia</Text>
                </View>
                <View style={[styles.statCard, { backgroundColor: '#17a2b8' }]}>
                  <Text style={styles.statNumero}>{estatisticas.quantidade}</Text>
                  <Text style={styles.statLabel}>Despesas</Text>
                </View>
              </View>

              {/* Formulário */}
              <View style={styles.form}>
                <Text style={styles.formTitulo}>{editandoId ? '✏️ Editar Despesa' : '➕ Nova Despesa'}</Text>
                
                <TextInput
                  style={styles.input}
                  placeholder="Descrição *"
                  placeholderTextColor="#999"
                  value={descricao}
                  onChangeText={setDescricao}
                />
                
                <TouchableOpacity style={styles.seletorBotao} onPress={() => setModalCategoriaVisivel(true)}>
                  <Text style={styles.seletorLabel}>Categoria</Text>
                  <Text style={styles.seletorValor}>{categoria}</Text>
                </TouchableOpacity>
                
                <TextInput
                  style={styles.inputValor}
                  placeholder="Valor (R$) *"
                  placeholderTextColor="#999"
                  value={valor}
                  onChangeText={handleValorChange}
                  keyboardType="numeric"
                />
                
                {/* Seletor de Data */}
                <TouchableOpacity style={styles.seletorBotao} onPress={() => setShowDatePicker(true)}>
                  <Text style={styles.seletorLabel}>Data da Despesa</Text>
                  <Text style={styles.seletorValor}>{formatarData(dataDespesa)}</Text>
                </TouchableOpacity>
                
                {showDatePicker && (
                  <DateTimePicker
                    value={dataDespesa}
                    mode="date"
                    display="default"
                    onChange={onDateChange}
                  />
                )}
                
                <TouchableOpacity style={styles.seletorBotao} onPress={() => setModalPagamentoVisivel(true)}>
                  <Text style={styles.seletorLabel}>Forma de Pagamento</Text>
                  <Text style={styles.seletorValor}>{formaPagamento}</Text>
                </TouchableOpacity>
                
                <TextInput
                  style={styles.input}
                  placeholder="Fornecedor (opcional)"
                  placeholderTextColor="#999"
                  value={fornecedor}
                  onChangeText={setFornecedor}
                />
                
                <TouchableOpacity style={styles.seletorBotao} onPress={() => setModalStatusVisivel(true)}>
                  <Text style={styles.seletorLabel}>Status</Text>
                  <Text style={[styles.seletorValor, status === 'pendente' && { color: '#dc3545' }]}>
                    {status === 'pago' ? '✅ Pago' : '⏳ Pendente'}
                  </Text>
                </TouchableOpacity>
                
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="Observações (opcional)"
                  placeholderTextColor="#999"
                  value={observacoes}
                  onChangeText={setObservacoes}
                  multiline
                  numberOfLines={2}
                />
                
                <View style={styles.botoesForm}>
                  {editandoId && (
                    <TouchableOpacity style={styles.botaoCancelar} onPress={limparFormulario}>
                      <Text style={styles.botaoCancelarTexto}>Cancelar</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity style={styles.botaoSalvar} onPress={salvarDespesa}>
                    <Text style={styles.botaoSalvarTexto}>{editandoId ? '💾 Atualizar' : '✓ Adicionar'}</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Lista de Despesas do Mês */}
              <Text style={styles.listaTitulo}>📋 Despesas de {getNomeMes(mesSelecionado)}/{anoSelecionado}</Text>

              {despesasFiltradas.length === 0 ? (
                <View style={styles.emptyContainer}>
                  <Text style={styles.emptyText}>Nenhuma despesa registrada</Text>
                  <Text style={styles.emptySubtext}>Adicione sua primeira despesa!</Text>
                </View>
              ) : (
                despesasFiltradas.map((item) => (
                  <View key={item.id} style={styles.despesaCard}>
                    <View style={styles.despesaHeader}>
                      <Text style={styles.despesaCategoria}>{item.categoria}</Text>
                      {renderStatusBadge(item.status)}
                    </View>
                    
                    <Text style={styles.despesaDescricao}>{item.descricao}</Text>
                    
                    {item.fornecedor ? (
                      <Text style={styles.despesaFornecedor}>🏢 {item.fornecedor}</Text>
                    ) : null}
                    
                    <View style={styles.despesaFooter}>
                      <Text style={styles.despesaData}>📅 {formatarData(new Date(item.dataDespesa))}</Text>
                      <Text style={styles.despesaValor}>{formatMoney(item.valor)}</Text>
                    </View>
                    
                    <View style={styles.despesaAcoes}>
                      <TouchableOpacity 
                        style={[styles.acaoBotao, styles.acaoStatus]}
                        onPress={() => alternarStatus(item)}
                      >
                        <Text style={styles.acaoTexto}>
                          {item.status === 'pago' ? '⏳ Marcar Pendente' : '✅ Marcar Pago'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity 
                        style={[styles.acaoBotao, styles.acaoEditar]}
                        onPress={() => editarDespesa(item)}
                      >
                        <Text style={styles.acaoTexto}>✏️ Editar</Text>
                      </TouchableOpacity>
                      <TouchableOpacity 
                        style={[styles.acaoBotao, styles.acaoExcluir]}
                        onPress={() => confirmarExclusao(item)}
                      >
                        <Text style={styles.acaoTexto}>🗑️</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
              
              {/* Espaço extra no final */}
              <View style={styles.bottomSpacer} />
            </ScrollView>
          )}

          {/* Conteúdo da Aba Histórico */}
          {abaAtiva === 'historico' && (
            <ScrollView 
              style={styles.scrollArea} 
              showsVerticalScrollIndicator={false}
              refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
              }
            >
              <Text style={styles.historicoTitulo}>📈 Histórico de Despesas</Text>
              
              {historico.length === 0 ? (
                <View style={styles.emptyContainer}>
                  <Text style={styles.emptyText}>Nenhum dado disponível</Text>
                  <Text style={styles.emptySubtext}>Adicione despesas para ver o histórico</Text>
                </View>
              ) : (
                <View style={styles.historicoContainer}>
                  <View style={styles.historicoHeader}>
                    <Text style={[styles.historicoCell, styles.historicoMes]}>Mês/Ano</Text>
                    <Text style={[styles.historicoCell, styles.historicoValor]}>Total</Text>
                    <Text style={[styles.historicoCell, styles.historicoQtd]}>Qtd</Text>
                  </View>
                  
                  {historico.map((item, index) => (
                    <TouchableOpacity 
                      key={index} 
                      style={styles.historicoRow}
                      onPress={() => {
                        setMesSelecionado(item.mes);
                        setAnoSelecionado(item.ano);
                        setAbaAtiva('atual');
                      }}
                    >
                      <Text style={[styles.historicoCell, styles.historicoMes]}>
                        {item.nomeMes}/{item.ano}
                      </Text>
                      <Text style={[styles.historicoCell, styles.historicoValor, { color: '#dc3545', fontWeight: 'bold' }]}>
                        {formatMoney(item.totalValor)}
                      </Text>
                      <Text style={[styles.historicoCell, styles.historicoQtd]}>
                        {item.quantidade}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              <Text style={styles.dicaTexto}>
                💡 Dica: Toque em um mês do histórico para ver os detalhes
              </Text>
              
              <View style={styles.bottomSpacer} />
            </ScrollView>
          )}

          {/* Modais - manter os mesmos do código original */}
          <Modal visible={modalCategoriaVisivel} transparent animationType="slide">
            <View style={styles.modalContainer}>
              <View style={styles.modalContent}>
                <Text style={styles.modalTitulo}>Selecione a Categoria</Text>
                <ScrollView>
                  {CATEGORIAS.map((cat) => (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.modalItem, categoria === cat && styles.modalItemSelecionado]}
                      onPress={() => {
                        setCategoria(cat);
                        setModalCategoriaVisivel(false);
                      }}
                    >
                      <Text style={[styles.modalItemTexto, categoria === cat && styles.modalItemTextoSelecionado]}>
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
                <TouchableOpacity style={styles.modalFechar} onPress={() => setModalCategoriaVisivel(false)}>
                  <Text style={styles.modalFecharTexto}>Fechar</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>

          <Modal visible={modalPagamentoVisivel} transparent animationType="slide">
            <View style={styles.modalContainer}>
              <View style={styles.modalContent}>
                <Text style={styles.modalTitulo}>Selecione a Forma de Pagamento</Text>
                <ScrollView>
                  {FORMAS_PAGAMENTO.map((forma) => (
                    <TouchableOpacity
                      key={forma}
                      style={[styles.modalItem, formaPagamento === forma && styles.modalItemSelecionado]}
                      onPress={() => {
                        setFormaPagamento(forma);
                        setModalPagamentoVisivel(false);
                      }}
                    >
                      <Text style={[styles.modalItemTexto, formaPagamento === forma && styles.modalItemTextoSelecionado]}>
                        {forma}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
                <TouchableOpacity style={styles.modalFechar} onPress={() => setModalPagamentoVisivel(false)}>
                  <Text style={styles.modalFecharTexto}>Fechar</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>

          <Modal visible={modalStatusVisivel} transparent animationType="slide">
            <View style={styles.modalContainer}>
              <View style={styles.modalContent}>
                <Text style={styles.modalTitulo}>Selecione o Status</Text>
                {STATUS.map((st) => (
                  <TouchableOpacity
                    key={st}
                    style={[styles.modalItem, status === st && styles.modalItemSelecionado]}
                    onPress={() => {
                      setStatus(st);
                      setModalStatusVisivel(false);
                    }}
                  >
                    <Text style={[styles.modalItemTexto, status === st && styles.modalItemTextoSelecionado]}>
                      {st === 'pago' ? '✅ Pago' : '⏳ Pendente'}
                    </Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity style={styles.modalFechar} onPress={() => setModalStatusVisivel(false)}>
                  <Text style={styles.modalFecharTexto}>Fechar</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>

          <Modal visible={modalMesVisivel} transparent animationType="slide">
            <View style={styles.modalContainer}>
              <View style={styles.modalContent}>
                <Text style={styles.modalTitulo}>Selecione o Mês</Text>
                <ScrollView>
                  {MESES.map((mes, index) => (
                    <TouchableOpacity
                      key={index}
                      style={[styles.modalItem, mesSelecionado === index + 1 && styles.modalItemSelecionado]}
                      onPress={() => selecionarMes(index + 1)}
                    >
                      <Text style={[styles.modalItemTexto, mesSelecionado === index + 1 && styles.modalItemTextoSelecionado]}>
                        {mes}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
                <TouchableOpacity style={styles.modalFechar} onPress={() => setModalMesVisivel(false)}>
                  <Text style={styles.modalFecharTexto}>Fechar</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>

          <Modal visible={modalAnoVisivel} transparent animationType="slide">
            <View style={styles.modalContainer}>
              <View style={styles.modalContent}>
                <Text style={styles.modalTitulo}>Selecione o Ano</Text>
                <ScrollView>
                  {anos.map((ano) => (
                    <TouchableOpacity
                      key={ano}
                      style={[styles.modalItem, anoSelecionado === parseInt(ano) && styles.modalItemSelecionado]}
                      onPress={() => selecionarAno(parseInt(ano))}
                    >
                      <Text style={[styles.modalItemTexto, anoSelecionado === parseInt(ano) && styles.modalItemTextoSelecionado]}>
                        {ano}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
                <TouchableOpacity style={styles.modalFechar} onPress={() => setModalAnoVisivel(false)}>
                  <Text style={styles.modalFecharTexto}>Fechar</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>

          {/* Modal - Confirmar Exclusão */}
          <Modal visible={modalExcluirVisivel} transparent animationType="fade">
            <View style={styles.modalContainer}>
              <View style={styles.modalConfirmContent}>
                <Text style={styles.modalConfirmTitulo}>⚠️ Confirmar exclusão</Text>
                <Text style={styles.modalConfirmTexto}>
                  Deseja realmente excluir esta despesa?
                </Text>
                <Text style={styles.modalConfirmDestaque}>
                  {despesaParaExcluir?.descricao}
                </Text>
                <Text style={styles.modalConfirmValor}>
                  {formatMoney(despesaParaExcluir?.valor || 0)}
                </Text>
                <View style={styles.modalConfirmBotoes}>
                  <TouchableOpacity style={styles.modalConfirmCancelar} onPress={() => setModalExcluirVisivel(false)}>
                    <Text style={styles.modalConfirmCancelarTexto}>Cancelar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.modalConfirmExcluir} onPress={excluirDespesa}>
                    <Text style={styles.modalConfirmExcluirTexto}>Excluir</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>

        </View>
      </KeyboardAvoidingView>
    </>
  );
}

// ============================================
// ESTILOS
// ============================================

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
    color: '#dc3545',
    fontWeight: 'bold',
  },
  titulo: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 15,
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
    color: '#dc3545',
    fontWeight: 'bold',
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  seletorContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 15,
    marginBottom: 15,
  },
  seletorBotao: {
    flex: 1,
    backgroundColor: 'white',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#ddd',
    alignItems: 'center',
  },
  seletorLabel: {
    fontSize: 12,
    color: '#999',
    marginBottom: 4,
  },
  seletorValor: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  statsContainer: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 15,
  },
  statCard: {
    flex: 1,
    padding: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  statNumero: {
    fontSize: 14,
    fontWeight: 'bold',
    color: 'white',
  },
  statLabel: {
    fontSize: 10,
    color: 'white',
    marginTop: 4,
  },
  form: {
    backgroundColor: 'white',
    padding: 15,
    borderRadius: 12,
    marginBottom: 15,
    elevation: 2,
  },
  formTitulo: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
    color: '#333',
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
  inputValor: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    marginBottom: 10,
    fontSize: 20,
    fontWeight: 'bold',
    backgroundColor: '#fff',
    textAlign: 'center',
  },
  textArea: {
    height: 60,
    textAlignVertical: 'top',
  },
  botoesForm: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 5,
  },
  botaoCancelar: {
    flex: 1,
    backgroundColor: '#6c757d',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  botaoCancelarTexto: {
    color: 'white',
    fontWeight: 'bold',
  },
  botaoSalvar: {
    flex: 2,
    backgroundColor: '#28a745',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  botaoSalvarTexto: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
  listaTitulo: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#555',
    marginBottom: 10,
  },
  despesaCard: {
    backgroundColor: 'white',
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
    elevation: 2,
  },
  despesaHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  despesaCategoria: {
    fontSize: 12,
    color: '#666',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  statusBadgeLarge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusText: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  statusTextLarge: {
    fontSize: 14,
  },
  despesaDescricao: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  despesaFornecedor: {
    fontSize: 12,
    color: '#666',
    marginBottom: 8,
  },
  despesaFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  despesaData: {
    fontSize: 11,
    color: '#999',
  },
  despesaValor: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#dc3545',
  },
  despesaAcoes: {
    flexDirection: 'row',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#eee',
    paddingTop: 10,
  },
  acaoBotao: {
    flex: 1,
    padding: 8,
    borderRadius: 6,
    alignItems: 'center',
  },
  acaoStatus: {
    backgroundColor: '#17a2b8',
  },
  acaoEditar: {
    backgroundColor: '#ffc107',
  },
  acaoExcluir: {
    backgroundColor: '#dc3545',
    flex: 0.3,
  },
  acaoTexto: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 11,
  },
  historicoTitulo: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  historicoContainer: {
    backgroundColor: 'white',
    borderRadius: 12,
    overflow: 'hidden',
    elevation: 2,
  },
  historicoHeader: {
    flexDirection: 'row',
    backgroundColor: '#dc3545',
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  historicoRow: {
    flexDirection: 'row',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  historicoCell: {
    fontSize: 13,
  },
  historicoMes: {
    flex: 2,
    fontWeight: 'bold',
    color: '#333',
  },
  historicoValor: {
    flex: 2,
    textAlign: 'right',
  },
  historicoQtd: {
    flex: 1,
    textAlign: 'center',
    color: '#666',
  },
  dicaTexto: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
    marginTop: 15,
    marginBottom: 10,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    backgroundColor: 'white',
    borderRadius: 12,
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
  bottomSpacer: {
    height: 30,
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
  modalTitulo: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  modalItem: {
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    alignItems: 'center',
  },
  modalItemSelecionado: {
    backgroundColor: '#dc3545',
  },
  modalItemTexto: {
    fontSize: 16,
    color: '#333',
  },
  modalItemTextoSelecionado: {
    color: 'white',
    fontWeight: 'bold',
  },
  modalFechar: {
    padding: 15,
    backgroundColor: '#6c757d',
    alignItems: 'center',
  },
  modalFecharTexto: {
    color: 'white',
    fontWeight: 'bold',
  },
  modalConfirmContent: {
    backgroundColor: 'white',
    borderRadius: 20,
    width: '85%',
    padding: 20,
    alignItems: 'center',
  },
  modalConfirmTitulo: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#dc3545',
    marginBottom: 15,
  },
  modalConfirmTexto: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 10,
  },
  modalConfirmDestaque: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  modalConfirmValor: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#dc3545',
    marginBottom: 20,
  },
  modalConfirmBotoes: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  modalConfirmCancelar: {
    flex: 1,
    backgroundColor: '#6c757d',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalConfirmCancelarTexto: {
    color: 'white',
    fontWeight: 'bold',
  },
  modalConfirmExcluir: {
    flex: 1,
    backgroundColor: '#dc3545',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalConfirmExcluirTexto: {
    color: 'white',
    fontWeight: 'bold',
  },
});