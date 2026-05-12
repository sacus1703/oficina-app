import { StyleSheet, Text, View, TextInput, TouchableOpacity, ScrollView, StatusBar, Alert, Modal, Share, KeyboardAvoidingView, Platform } from 'react-native';
import { useState, useEffect } from 'react';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { formatMoney, formatMoneyInput, parseMoney } from './utils/formatters';

// ============================================
// FUNÇÃO DE FORMATAÇÃO DE TELEFONE
// ============================================

function formatarTelefone(texto: string) {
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
}

// ============================================
// TIPOS
// ============================================

type ConfiguracaoEmpresa = {
  nomeOficina: string;
  cnpj: string;
  endereco: string;
  telefone: string;
  email: string;
  responsavel: string;
  cidade: string;
  logo?: string;
  mensagemRodape?: string;
};

type ItemServico = {
  id: string;
  equipamento: string;
  descricao: string;
  valor: number;
};

type DadosOrcamento = {
  clienteNome: string;
  clienteTelefone: string;
  clienteTelefoneRaw: string;
  clienteEmail: string;
  itens: ItemServico[];
  validade: string;
  observacoes: string;
};

type OrcamentoGerado = {
  id: string;
  numero: number;
  dados: DadosOrcamento;
  configEmpresa: ConfiguracaoEmpresa;
  data: string;
};

// ============================================
// CONFIGURAÇÕES PADRÃO
// ============================================

const CONFIG_PADRAO: ConfiguracaoEmpresa = {
  nomeOficina: 'OFICINA DO SEU SOGRO',
  cnpj: '12.345.678/0001-90',
  endereco: 'Rua das Oficinas, 123 - Centro',
  telefone: '(11) 99999-9999',
  email: 'contato@oficinadoseusogro.com.br',
  responsavel: 'João Silva',
  cidade: 'São Paulo/SP',
  mensagemRodape: 'Este orçamento é válido por 30 dias'
};

const VALIDADE_OPCOES = ['7 dias', '15 dias', '30 dias', '60 dias', '90 dias'];

// ============================================
// STORAGE KEYS
// ============================================

const STORAGE_KEYS = {
  CONFIG_EMPRESA: '@orcamento_config_empresa',
  ULTIMO_NUMERO: '@orcamento_ultimo_numero',
  ORCAMENTOS_SALVOS: '@orcamento_orcamentos_salvos',
};

// ============================================
// FUNÇÕES DE ARMAZENAMENTO
// ============================================

async function salvarConfiguracaoEmpresa(config: ConfiguracaoEmpresa): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.CONFIG_EMPRESA, JSON.stringify(config));
  } catch (error) {
    console.error('Erro ao salvar configuração:', error);
  }
}

async function carregarConfiguracaoEmpresa(): Promise<ConfiguracaoEmpresa> {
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

async function getProximoNumeroOrcamento(): Promise<number> {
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

async function atualizarUltimoNumeroOrcamento(numero: number): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.ULTIMO_NUMERO, numero.toString());
  } catch (error) {
    console.error('Erro ao atualizar número:', error);
  }
}

async function salvarOrcamento(orcamento: OrcamentoGerado): Promise<void> {
  try {
    const orcamentos = await carregarOrcamentosSalvos();
    orcamentos.unshift(orcamento);
    await AsyncStorage.setItem(STORAGE_KEYS.ORCAMENTOS_SALVOS, JSON.stringify(orcamentos.slice(0, 100)));
  } catch (error) {
    console.error('Erro ao salvar orçamento:', error);
  }
}

async function carregarOrcamentosSalvos(): Promise<OrcamentoGerado[]> {
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEYS.ORCAMENTOS_SALVOS);
    if (saved) {
      return JSON.parse(saved);
    }
    return [];
  } catch (error) {
    console.error('Erro ao carregar orçamentos:', error);
    return [];
  }
}

// ============================================
// TELA PRINCIPAL
// ============================================

export default function OrcamentoScreen() {
  const [configEmpresa, setConfigEmpresa] = useState<ConfiguracaoEmpresa>(CONFIG_PADRAO);
  const [modalConfigVisivel, setModalConfigVisivel] = useState(false);
  const [configEdit, setConfigEdit] = useState<ConfiguracaoEmpresa>(CONFIG_PADRAO);
  
  const [dadosOrcamento, setDadosOrcamento] = useState<DadosOrcamento>({
    clienteNome: '',
    clienteTelefone: '',
    clienteTelefoneRaw: '',
    clienteEmail: '',
    itens: [{ id: Date.now().toString(), equipamento: '', descricao: '', valor: 0 }],
    validade: '30 dias',
    observacoes: ''
  });
  
  const [orcamentoGerado, setOrcamentoGerado] = useState<OrcamentoGerado | null>(null);
  const [modalPreviewVisivel, setModalPreviewVisivel] = useState(false);
  const [ultimoNumeroOrcamento, setUltimoNumeroOrcamento] = useState(0);

  // Carregar dados iniciais
  useEffect(() => {
    carregarConfiguracoes();
    carregarUltimoNumeroOrcamento();
  }, []);

  const carregarConfiguracoes = async () => {
    const saved = await carregarConfiguracaoEmpresa();
    setConfigEmpresa(saved);
    setConfigEdit(saved);
  };

  const salvarConfiguracoes = async () => {
    await salvarConfiguracaoEmpresa(configEdit);
    setConfigEmpresa(configEdit);
    setModalConfigVisivel(false);
    Alert.alert('Sucesso', 'Configurações salvas!');
  };

  const carregarUltimoNumeroOrcamento = async () => {
    const numero = await getProximoNumeroOrcamento();
    setUltimoNumeroOrcamento(numero - 1);
  };

  // Função para formatar telefone
  const handleTelefoneChange = (text: string) => {
    const { formatado, raw } = formatarTelefone(text);
    setDadosOrcamento(prev => ({
      ...prev,
      clienteTelefone: formatado,
      clienteTelefoneRaw: raw
    }));
  };

  // Funções para gerenciar múltiplos itens
  const adicionarItem = () => {
    setDadosOrcamento(prev => ({
      ...prev,
      itens: [...prev.itens, { id: Date.now().toString(), equipamento: '', descricao: '', valor: 0 }]
    }));
  };

  const removerItem = (id: string) => {
    if (dadosOrcamento.itens.length === 1) {
      Alert.alert('Atenção', 'Mantenha pelo menos um serviço no orçamento');
      return;
    }
    setDadosOrcamento(prev => ({
      ...prev,
      itens: prev.itens.filter(item => item.id !== id)
    }));
  };

  const atualizarItem = (id: string, campo: keyof ItemServico, valor: string | number) => {
    setDadosOrcamento(prev => ({
      ...prev,
      itens: prev.itens.map(item => 
        item.id === id ? { ...item, [campo]: valor } : item
      )
    }));
  };

  const handleValorItemChange = (id: string, text: string) => {
    const formatted = formatMoneyInput(text);
    const valorNumerico = parseMoney(formatted);
    atualizarItem(id, 'valor', isNaN(valorNumerico) ? 0 : valorNumerico);
  };

  const calcularTotalOrcamento = () => {
    return dadosOrcamento.itens.reduce((sum, item) => sum + item.valor, 0);
  };

  const limparFormulario = () => {
    setDadosOrcamento({
      clienteNome: '',
      clienteTelefone: '',
      clienteTelefoneRaw: '',
      clienteEmail: '',
      itens: [{ id: Date.now().toString(), equipamento: '', descricao: '', valor: 0 }],
      validade: '30 dias',
      observacoes: ''
    });
  };

  const gerarTextoOrcamento = (dados: DadosOrcamento, config: ConfiguracaoEmpresa, numero: number) => {
    const dataAtual = new Date().toLocaleDateString('pt-BR');
    const dataValidade = new Date();
    const diasValidade = parseInt(dados.validade.split(' ')[0]);
    dataValidade.setDate(dataValidade.getDate() + diasValidade);
    const dataValidadeStr = dataValidade.toLocaleDateString('pt-BR');
    const totalOrcamento = calcularTotalOrcamento();
    const valorFormatado = formatMoney(totalOrcamento);
    
    let itensTexto = '';
    dados.itens.forEach((item, index) => {
      itensTexto += `
${index + 1}. Equipamento: ${item.equipamento || 'Não informado'}
   Descrição: ${item.descricao || 'Não informada'}
   Valor: ${formatMoney(item.valor)}
`;
    });
    
    return `
${'='.repeat(50)}
                    ${config.nomeOficina}
${'='.repeat(50)}
CNPJ: ${config.cnpj}
${config.endereco} - ${config.cidade}
Tel: ${config.telefone} | Email: ${config.email}
Resp: ${config.responsavel}
${'='.repeat(50)}

ORÇAMENTO Nº ${String(numero).padStart(6, '0')}
Data: ${dataAtual}
Válido até: ${dataValidadeStr}

${'-'.repeat(50)}
DADOS DO CLIENTE
${'-'.repeat(50)}
Nome: ${dados.clienteNome}
${dados.clienteTelefone ? `Telefone: ${dados.clienteTelefone}` : ''}
${dados.clienteEmail ? `E-mail: ${dados.clienteEmail}` : ''}

${'-'.repeat(50)}
SERVIÇOS ORÇADOS
${'-'.repeat(50)}
${itensTexto}
${'-'.repeat(50)}
VALOR TOTAL: ${valorFormatado}
${'-'.repeat(50)}

${dados.observacoes ? `Observações: ${dados.observacoes}\n` : ''}

Condições:
• Este orçamento é válido até ${dataValidadeStr}
• Os preços podem sofrer alterações após este período
• Serviço com garantia de 90 dias

${config.cidade}, ${dataAtual}

Assinatura do Cliente: ____________________

${'='.repeat(50)}
${config.mensagemRodape || 'Este documento é uma proposta comercial'}
${'='.repeat(50)}
    `;
  };

  const gerarOrcamento = async () => {
    if (!dadosOrcamento.clienteNome.trim()) {
      Alert.alert('Atenção', 'Digite o nome do cliente!');
      return;
    }
    
    const itensValidos = dadosOrcamento.itens.some(item => item.equipamento.trim() && item.descricao.trim() && item.valor > 0);
    if (!itensValidos) {
      Alert.alert('Atenção', 'Adicione pelo menos um serviço completo (equipamento, descrição e valor)!');
      return;
    }
    
    if (calcularTotalOrcamento() <= 0) {
      Alert.alert('Atenção', 'Digite um valor válido para o serviço!');
      return;
    }

    const novoNumero = ultimoNumeroOrcamento + 1;
    const novoOrcamento: OrcamentoGerado = {
      id: Date.now().toString(),
      numero: novoNumero,
      dados: { ...dadosOrcamento, itens: [...dadosOrcamento.itens] },
      configEmpresa: { ...configEmpresa },
      data: new Date().toISOString()
    };

    setOrcamentoGerado(novoOrcamento);
    setUltimoNumeroOrcamento(novoNumero);
    await atualizarUltimoNumeroOrcamento(novoNumero);
    await salvarOrcamento(novoOrcamento);
    
    setModalPreviewVisivel(true);
  };

  const compartilharOrcamento = async () => {
    if (!orcamentoGerado) return;
    
    const textoOrcamento = gerarTextoOrcamento(orcamentoGerado.dados, orcamentoGerado.configEmpresa, orcamentoGerado.numero);
    
    try {
      await Share.share({
        message: textoOrcamento,
        title: `Orçamento ${String(orcamentoGerado.numero).padStart(6, '0')}`
      });
    } catch (error) {
      console.error('Erro ao compartilhar:', error);
      Alert.alert('Erro', 'Não foi possível compartilhar o orçamento');
    }
  };

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor="#f5f5f5" />
      <KeyboardAvoidingView 
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        <View style={styles.container}>
          
          {/* Header customizado */}
          <View style={styles.header}>
            <TouchableOpacity onPress={() => router.back()} style={styles.botaoVoltar}>
              <Text style={styles.botaoVoltarTexto}>←</Text>
            </TouchableOpacity>
            
            <Text style={styles.titulo}>Orçamento</Text>
            
            <TouchableOpacity 
              style={styles.botaoConfig}
              onPress={() => {
                setConfigEdit(configEmpresa);
                setModalConfigVisivel(true);
              }}
            >
              <Text style={styles.botaoConfigTexto}>⚙️</Text>
            </TouchableOpacity>
          </View>

          <ScrollView 
            style={styles.scrollArea}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {/* DADOS DO CLIENTE */}
            <View style={styles.card}>
              <Text style={styles.cardTitulo}>👤 Dados do Cliente</Text>
              
              <TextInput
                style={styles.input}
                placeholder="Nome do Cliente *"
                placeholderTextColor="#999"
                value={dadosOrcamento.clienteNome}
                onChangeText={(text) => setDadosOrcamento(prev => ({ ...prev, clienteNome: text }))}
              />
              
              <TextInput
                style={styles.input}
                placeholder="(  ) 9 9999-9999"
                placeholderTextColor="#999"
                value={dadosOrcamento.clienteTelefone}
                onChangeText={handleTelefoneChange}
                keyboardType="numeric"
                maxLength={15}
              />
              
              <TextInput
                style={styles.input}
                placeholder="E-mail (opcional)"
                placeholderTextColor="#999"
                value={dadosOrcamento.clienteEmail}
                onChangeText={(text) => setDadosOrcamento(prev => ({ ...prev, clienteEmail: text }))}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            {/* SERVIÇOS - MÚLTIPLOS ITENS */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitulo}>🔧 Serviços</Text>
                <TouchableOpacity style={styles.botaoAdicionarItem} onPress={adicionarItem}>
                  <Text style={styles.botaoAdicionarItemTexto}>+ Adicionar Item</Text>
                </TouchableOpacity>
              </View>
              
              {dadosOrcamento.itens.map((item, index) => (
                <View key={item.id} style={styles.itemContainer}>
                  <View style={styles.itemHeader}>
                    <Text style={styles.itemNumero}>Item {index + 1}</Text>
                    <TouchableOpacity 
                      style={styles.botaoRemoverItem}
                      onPress={() => removerItem(item.id)}
                    >
                      <Text style={styles.botaoRemoverItemTexto}>🗑️ Remover</Text>
                    </TouchableOpacity>
                  </View>
                  
                  <TextInput
                    style={styles.input}
                    placeholder="Equipamento *"
                    placeholderTextColor="#999"
                    value={item.equipamento}
                    onChangeText={(text) => atualizarItem(item.id, 'equipamento', text)}
                  />
                  
                  <TextInput
                    style={[styles.input, styles.textArea]}
                    placeholder="Descrição do Serviço *"
                    placeholderTextColor="#999"
                    value={item.descricao}
                    onChangeText={(text) => atualizarItem(item.id, 'descricao', text)}
                    multiline
                    numberOfLines={3}
                    textAlignVertical="top"
                  />
                  
                  <TextInput
                    style={styles.inputValor}
                    placeholder="Valor (R$) *"
                    placeholderTextColor="#999"
                    value={formatMoney(item.valor)}
                    onChangeText={(text) => handleValorItemChange(item.id, text)}
                    keyboardType="numeric"
                  />
                </View>
              ))}
              
              <View style={styles.totalContainer}>
                <Text style={styles.totalLabel}>TOTAL DO ORÇAMENTO:</Text>
                <Text style={styles.totalValor}>{formatMoney(calcularTotalOrcamento())}</Text>
              </View>
            </View>

            {/* VALIDADE E OBSERVAÇÕES */}
            <View style={styles.card}>
              <Text style={styles.cardTitulo}>📅 Validade</Text>
              
              <View style={styles.validadeContainer}>
                {VALIDADE_OPCOES.map((validade) => (
                  <TouchableOpacity
                    key={validade}
                    style={[
                      styles.validadeOpcao,
                      dadosOrcamento.validade === validade && styles.validadeOpcaoAtiva
                    ]}
                    onPress={() => setDadosOrcamento(prev => ({ ...prev, validade: validade }))}
                  >
                    <Text style={[
                      styles.validadeOpcaoTexto,
                      dadosOrcamento.validade === validade && styles.validadeOpcaoTextoAtivo
                    ]}>
                      {validade}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              
              <Text style={styles.label}>Observações Gerais</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Observações adicionais (opcional)"
                placeholderTextColor="#999"
                value={dadosOrcamento.observacoes}
                onChangeText={(text) => setDadosOrcamento(prev => ({ ...prev, observacoes: text }))}
                multiline
                numberOfLines={3}
              />
            </View>

            {/* BOTÕES DE AÇÃO */}
            <View style={styles.botoesContainer}>
              <TouchableOpacity style={styles.botaoLimpar} onPress={limparFormulario}>
                <Text style={styles.botaoLimparTexto}>🗑️ Limpar</Text>
              </TouchableOpacity>
              
              <TouchableOpacity style={styles.botaoGerar} onPress={gerarOrcamento}>
                <Text style={styles.botaoGerarTexto}>👁️ Visualizar Orçamento</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>

          {/* MODAIS... (manter iguais) */}
          <Modal
            visible={modalConfigVisivel}
            animationType="slide"
            transparent={true}
            onRequestClose={() => setModalConfigVisivel(false)}
          >
            <View style={styles.modalContainer}>
              <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitulo}>Configurações da Empresa</Text>
                  <TouchableOpacity onPress={() => setModalConfigVisivel(false)}>
                    <Text style={styles.modalFechar}>✗</Text>
                  </TouchableOpacity>
                </View>
                
                <ScrollView showsVerticalScrollIndicator={false}>
                  <Text style={styles.labelConfig}>Nome da Oficina</Text>
                  <TextInput
                    style={styles.inputConfig}
                    placeholder="Nome da Oficina"
                    value={configEdit.nomeOficina}
                    onChangeText={(text) => setConfigEdit(prev => ({ ...prev, nomeOficina: text }))}
                  />
                  
                  <Text style={styles.labelConfig}>CNPJ</Text>
                  <TextInput
                    style={styles.inputConfig}
                    placeholder="CNPJ"
                    value={configEdit.cnpj}
                    onChangeText={(text) => setConfigEdit(prev => ({ ...prev, cnpj: text }))}
                  />
                  
                  <Text style={styles.labelConfig}>Endereço</Text>
                  <TextInput
                    style={styles.inputConfig}
                    placeholder="Endereço"
                    value={configEdit.endereco}
                    onChangeText={(text) => setConfigEdit(prev => ({ ...prev, endereco: text }))}
                  />
                  
                  <Text style={styles.labelConfig}>Cidade/UF</Text>
                  <TextInput
                    style={styles.inputConfig}
                    placeholder="Cidade/UF"
                    value={configEdit.cidade}
                    onChangeText={(text) => setConfigEdit(prev => ({ ...prev, cidade: text }))}
                  />
                  
                  <Text style={styles.labelConfig}>Telefone</Text>
                  <TextInput
                    style={styles.inputConfig}
                    placeholder="Telefone"
                    value={configEdit.telefone}
                    onChangeText={(text) => setConfigEdit(prev => ({ ...prev, telefone: text }))}
                    keyboardType="phone-pad"
                  />
                  
                  <Text style={styles.labelConfig}>E-mail</Text>
                  <TextInput
                    style={styles.inputConfig}
                    placeholder="E-mail"
                    value={configEdit.email}
                    onChangeText={(text) => setConfigEdit(prev => ({ ...prev, email: text }))}
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                  
                  <Text style={styles.labelConfig}>Responsável</Text>
                  <TextInput
                    style={styles.inputConfig}
                    placeholder="Responsável"
                    value={configEdit.responsavel}
                    onChangeText={(text) => setConfigEdit(prev => ({ ...prev, responsavel: text }))}
                  />
                  
                  <Text style={styles.labelConfig}>Mensagem do Rodapé</Text>
                  <TextInput
                    style={[styles.inputConfig, styles.textAreaConfig]}
                    placeholder="Mensagem personalizada"
                    value={configEdit.mensagemRodape}
                    onChangeText={(text) => setConfigEdit(prev => ({ ...prev, mensagemRodape: text }))}
                    multiline
                    numberOfLines={2}
                  />
                </ScrollView>
                
                <TouchableOpacity style={styles.botaoSalvarConfig} onPress={salvarConfiguracoes}>
                  <Text style={styles.botaoSalvarConfigTexto}>Salvar Configurações</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>

          <Modal
            visible={modalPreviewVisivel}
            animationType="slide"
            transparent={true}
            onRequestClose={() => setModalPreviewVisivel(false)}
          >
            <View style={styles.modalContainerPreview}>
              <View style={styles.modalContentPreview}>
                <View style={styles.modalHeaderPreview}>
                  <Text style={styles.modalTitulo}>Prévia do Orçamento</Text>
                  <TouchableOpacity onPress={() => setModalPreviewVisivel(false)}>
                    <Text style={styles.modalFechar}>✗</Text>
                  </TouchableOpacity>
                </View>
                
                <ScrollView style={styles.previewScroll}>
                  <View style={styles.previewOrcamento}>
                    <Text style={styles.previewEmpresa}>{configEmpresa.nomeOficina}</Text>
                    <Text style={styles.previewEmpresaInfo}>CNPJ: {configEmpresa.cnpj}</Text>
                    <Text style={styles.previewEmpresaInfo}>{configEmpresa.endereco} - {configEmpresa.cidade}</Text>
                    <Text style={styles.previewEmpresaInfo}>Tel: {configEmpresa.telefone} | Email: {configEmpresa.email}</Text>
                    <Text style={styles.previewEmpresaInfo}>Resp: {configEmpresa.responsavel}</Text>
                    
                    <Text style={styles.previewNumero}>
                      ORÇAMENTO Nº {String(ultimoNumeroOrcamento + 1).padStart(6, '0')}
                    </Text>
                    
                    <View style={styles.previewLinha}>
                      <Text style={styles.previewLabel}>Data:</Text>
                      <Text style={styles.previewValor}>{new Date().toLocaleDateString('pt-BR')}</Text>
                    </View>
                    
                    <View style={styles.previewLinha}>
                      <Text style={styles.previewLabel}>Válido até:</Text>
                      <Text style={styles.previewValor}>
                        {(() => {
                          const data = new Date();
                          data.setDate(data.getDate() + parseInt(dadosOrcamento.validade.split(' ')[0]));
                          return data.toLocaleDateString('pt-BR');
                        })()}
                      </Text>
                    </View>
                    
                    <View style={styles.previewDivider} />
                    
                    <Text style={styles.previewSubTitulo}>DADOS DO CLIENTE</Text>
                    <View style={styles.previewLinha}>
                      <Text style={styles.previewLabel}>Nome:</Text>
                      <Text style={styles.previewValor}>{dadosOrcamento.clienteNome}</Text>
                    </View>
                    
                    {dadosOrcamento.clienteTelefone ? (
                      <View style={styles.previewLinha}>
                        <Text style={styles.previewLabel}>Telefone:</Text>
                        <Text style={styles.previewValor}>{dadosOrcamento.clienteTelefone}</Text>
                      </View>
                    ) : null}
                    
                    {dadosOrcamento.clienteEmail ? (
                      <View style={styles.previewLinha}>
                        <Text style={styles.previewLabel}>E-mail:</Text>
                        <Text style={styles.previewValor}>{dadosOrcamento.clienteEmail}</Text>
                      </View>
                    ) : null}
                    
                    <View style={styles.previewDivider} />
                    
                    <Text style={styles.previewSubTitulo}>SERVIÇOS ORÇADOS</Text>
                    {dadosOrcamento.itens.map((item, index) => (
                      <View key={item.id} style={styles.previewItem}>
                        <Text style={styles.previewItemNumero}>Item {index + 1}</Text>
                        <Text style={styles.previewItemEquipamento}>Equipamento: {item.equipamento || 'Não informado'}</Text>
                        <Text style={styles.previewItemDescricao}>Descrição: {item.descricao || 'Não informada'}</Text>
                        <Text style={styles.previewItemValor}>Valor: {formatMoney(item.valor)}</Text>
                      </View>
                    ))}
                    
                    <View style={styles.previewTotal}>
                      <Text style={styles.previewTotalLabel}>TOTAL:</Text>
                      <Text style={styles.previewTotalValor}>{formatMoney(calcularTotalOrcamento())}</Text>
                    </View>
                    
                    {dadosOrcamento.observacoes ? (
                      <View style={styles.previewObservacao}>
                        <Text style={styles.previewLabel}>Observações:</Text>
                        <Text style={styles.previewValor}>{dadosOrcamento.observacoes}</Text>
                      </View>
                    ) : null}
                    
                    <View style={styles.previewObservacao}>
                      <Text style={styles.previewLabel}>Condições:</Text>
                      <Text style={styles.previewValor}>• Garantia de 90 dias</Text>
                      <Text style={styles.previewValor}>• Preços sujeitos a reajuste</Text>
                    </View>
                    
                    <View style={styles.previewAssinatura}>
                      <Text>{configEmpresa.cidade}, {new Date().toLocaleDateString('pt-BR')}</Text>
                      <View style={styles.previewLinhaAssinatura} />
                      <Text style={styles.previewAssinaturaTexto}>Assinatura do Cliente</Text>
                    </View>
                  </View>
                </ScrollView>
                
                <View style={styles.botoesPreview}>
                  <TouchableOpacity style={styles.botaoCompartilhar} onPress={compartilharOrcamento}>
                    <Text style={styles.botaoPreviewTexto}>📤 Compartilhar</Text>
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
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingHorizontal: 0,
  },
  botaoVoltar: {
    paddingVertical: 8,
    paddingHorizontal: 8,
    minWidth: 44,
    alignItems: 'center',
  },
  botaoVoltarTexto: {
    fontSize: 20,
    color: '#fd7e14',
    fontWeight: 'bold',
  },
  titulo: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
  },
  botaoConfig: {
    backgroundColor: '#6c757d',
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  botaoConfigTexto: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  card: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 15,
    marginBottom: 15,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  cardTitulo: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  botaoAdicionarItem: {
    backgroundColor: '#28a745',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  botaoAdicionarItemTexto: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  itemContainer: {
    backgroundColor: '#f9f9f9',
    borderRadius: 10,
    padding: 12,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: '#eee',
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  itemNumero: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#fd7e14',
  },
  botaoRemoverItem: {
    backgroundColor: '#dc3545',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  botaoRemoverItemTexto: {
    color: 'white',
    fontSize: 10,
    fontWeight: 'bold',
  },
  totalContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#ddd',
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  totalValor: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fd7e14',
  },
  label: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#555',
    marginBottom: 8,
    marginTop: 5,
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
    marginBottom: 5,
    fontSize: 20,
    fontWeight: 'bold',
    backgroundColor: '#fff',
    textAlign: 'center',
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  validadeContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  validadeOpcao: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#e9ecef',
  },
  validadeOpcaoAtiva: {
    backgroundColor: '#fd7e14',
  },
  validadeOpcaoTexto: {
    fontSize: 12,
    color: '#666',
  },
  validadeOpcaoTextoAtivo: {
    color: 'white',
    fontWeight: 'bold',
  },
  botoesContainer: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 30,
  },
  botaoLimpar: {
    flex: 1,
    backgroundColor: '#dc3545',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  botaoLimparTexto: {
    color: 'white',
    fontWeight: 'bold',
  },
  botaoGerar: {
    flex: 2,
    backgroundColor: '#fd7e14',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  botaoGerarTexto: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainerPreview: {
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
  modalContentPreview: {
    backgroundColor: 'white',
    borderRadius: 20,
    width: '95%',
    height: '90%',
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
  modalHeaderPreview: {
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
  labelConfig: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#666',
    marginLeft: 10,
    marginTop: 10,
  },
  inputConfig: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    margin: 10,
    fontSize: 14,
  },
  textAreaConfig: {
    height: 60,
    textAlignVertical: 'top',
  },
  botaoSalvarConfig: {
    backgroundColor: '#28a745',
    padding: 14,
    margin: 15,
    borderRadius: 8,
    alignItems: 'center',
  },
  botaoSalvarConfigTexto: {
    color: 'white',
    fontWeight: 'bold',
  },
  previewScroll: {
    flex: 1,
    padding: 20,
  },
  previewOrcamento: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#ddd',
    padding: 20,
    borderRadius: 8,
  },
  previewEmpresa: {
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 5,
  },
  previewEmpresaInfo: {
    fontSize: 10,
    textAlign: 'center',
    color: '#666',
  },
  previewNumero: {
    fontSize: 14,
    fontWeight: 'bold',
    textAlign: 'center',
    marginVertical: 15,
  },
  previewSubTitulo: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#fd7e14',
    marginVertical: 8,
  },
  previewLinha: {
    marginBottom: 8,
  },
  previewLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#666',
    marginBottom: 2,
  },
  previewValor: {
    fontSize: 14,
    color: '#333',
  },
  previewDivider: {
    height: 1,
    backgroundColor: '#eee',
    marginVertical: 10,
  },
  previewItem: {
    backgroundColor: '#f9f9f9',
    padding: 10,
    borderRadius: 8,
    marginBottom: 10,
  },
  previewItemNumero: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#fd7e14',
    marginBottom: 5,
  },
  previewItemEquipamento: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#333',
  },
  previewItemDescricao: {
    fontSize: 12,
    color: '#666',
    marginTop: 3,
  },
  previewItemValor: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#28a745',
    marginTop: 5,
  },
  previewTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 15,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: '#ddd',
  },
  previewTotalLabel: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  previewTotalValor: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fd7e14',
  },
  previewObservacao: {
    backgroundColor: '#f5f5f5',
    padding: 10,
    borderRadius: 8,
    marginVertical: 10,
  },
  previewAssinatura: {
    marginTop: 30,
    alignItems: 'center',
  },
  previewLinhaAssinatura: {
    width: '80%',
    borderBottomWidth: 1,
    borderBottomColor: '#000',
    marginVertical: 10,
  },
  previewAssinaturaTexto: {
    fontSize: 10,
    color: '#666',
  },
  botoesPreview: {
    flexDirection: 'row',
    gap: 10,
    padding: 15,
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  botaoCompartilhar: {
    flex: 1,
    backgroundColor: '#fd7e14',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  botaoPreviewTexto: {
    color: 'white',
    fontWeight: 'bold',
  },
});