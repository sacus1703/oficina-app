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
  motorEcia: string;
  cidade: string;
};

type DadosRecibo = {
  clienteNome: string;
  clienteTelefone: string;
  clienteTelefoneRaw: string;
  clienteEmail: string;
  equipamento: string;
  descricao: string;
  valor: number;
  formaPagamento: string;
  observacoes: string;
};

type ReciboGerado = {
  id: string;
  numero: number;
  dados: DadosRecibo;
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
  motorEcia: '987654/SP',
  cidade: 'São Paulo/SP'
};

const FORMAS_PAGAMENTO = ['Dinheiro', 'PIX', 'Cartão de Débito', 'Cartão de Crédito', 'Transferência Bancária'];

// ============================================
// TELA PRINCIPAL
// ============================================

export default function ReciboScreen() {
  const [configEmpresa, setConfigEmpresa] = useState<ConfiguracaoEmpresa>(CONFIG_PADRAO);
  const [modalConfigVisivel, setModalConfigVisivel] = useState(false);
  const [configEdit, setConfigEdit] = useState<ConfiguracaoEmpresa>(CONFIG_PADRAO);
  
  const [dadosRecibo, setDadosRecibo] = useState<DadosRecibo>({
    clienteNome: '',
    clienteTelefone: '',
    clienteTelefoneRaw: '',
    clienteEmail: '',
    equipamento: '',
    descricao: '',
    valor: 0,
    formaPagamento: 'Dinheiro',
    observacoes: ''
  });
  
  const [reciboGerado, setReciboGerado] = useState<ReciboGerado | null>(null);
  const [modalPreviewVisivel, setModalPreviewVisivel] = useState(false);
  const [ultimoNumeroRecibo, setUltimoNumeroRecibo] = useState(0);

  // ============================================
  // CARREGAR DADOS INICIAIS
  // ============================================

  useEffect(() => {
    carregarConfiguracoes();
    carregarUltimoNumeroRecibo();
  }, []);

  const carregarConfiguracoes = async () => {
    try {
      const saved = await AsyncStorage.getItem('@config_empresa');
      if (saved) {
        setConfigEmpresa(JSON.parse(saved));
        setConfigEdit(JSON.parse(saved));
      }
    } catch (error) {
      console.error('Erro ao carregar configurações:', error);
    }
  };

  const salvarConfiguracoes = async () => {
    try {
      await AsyncStorage.setItem('@config_empresa', JSON.stringify(configEdit));
      setConfigEmpresa(configEdit);
      setModalConfigVisivel(false);
      Alert.alert('Sucesso', 'Configurações salvas!');
    } catch (error) {
      console.error('Erro ao salvar configurações:', error);
      Alert.alert('Erro', 'Não foi possível salvar as configurações');
    }
  };

  const carregarUltimoNumeroRecibo = async () => {
    try {
      const saved = await AsyncStorage.getItem('@ultimo_numero_recibo');
      if (saved) {
        setUltimoNumeroRecibo(parseInt(saved));
      } else {
        setUltimoNumeroRecibo(0);
      }
    } catch (error) {
      console.error('Erro ao carregar número:', error);
    }
  };

  const salvarUltimoNumeroRecibo = async (numero: number) => {
    try {
      await AsyncStorage.setItem('@ultimo_numero_recibo', numero.toString());
    } catch (error) {
      console.error('Erro ao salvar número:', error);
    }
  };

  // ============================================
  // FUNÇÕES DO FORMULÁRIO
  // ============================================

  const handleTelefoneChange = (text: string) => {
    const { formatado, raw } = formatarTelefone(text);
    setDadosRecibo(prev => ({
      ...prev,
      clienteTelefone: formatado,
      clienteTelefoneRaw: raw
    }));
  };

  const handleValorChange = (text: string) => {
    const formatted = formatMoneyInput(text);
    const valorNumerico = parseMoney(formatted);
    setDadosRecibo(prev => ({
      ...prev,
      valor: isNaN(valorNumerico) ? 0 : valorNumerico
    }));
  };

  const limparFormulario = () => {
    setDadosRecibo({
      clienteNome: '',
      clienteTelefone: '',
      clienteTelefoneRaw: '',
      clienteEmail: '',
      equipamento: '',
      descricao: '',
      valor: 0,
      formaPagamento: 'Dinheiro',
      observacoes: ''
    });
  };

  // ============================================
  // GERAR TEXTO DO RECIBO PARA COMPARTILHAR
  // ============================================

  const gerarTextoRecibo = (dados: DadosRecibo, config: ConfiguracaoEmpresa, numero: number) => {
    const dataAtual = new Date().toLocaleDateString('pt-BR');
    const valorFormatado = formatMoney(dados.valor);
    
    return `
${'='.repeat(50)}
                    ${config.nomeOficina}
${'='.repeat(50)}
CNPJ: ${config.cnpj}
${config.endereco} - ${config.cidade}
Tel: ${config.telefone} | Email: ${config.email}
Motorícia: ${config.motorEcia} | Resp: ${config.responsavel}
${'='.repeat(50)}

RECIBO Nº ${String(numero).padStart(6, '0')}
Data: ${dataAtual}

${'-'.repeat(50)}
DADOS DO CLIENTE
${'-'.repeat(50)}
Nome: ${dados.clienteNome}
${dados.clienteTelefone ? `Telefone: ${dados.clienteTelefone}` : ''}
${dados.clienteEmail ? `E-mail: ${dados.clienteEmail}` : ''}

${'-'.repeat(50)}
DADOS DO SERVIÇO
${'-'.repeat(50)}
Equipamento: ${dados.equipamento}
Descrição: ${dados.descricao}

${'-'.repeat(50)}
VALORES
${'-'.repeat(50)}
Valor: ${valorFormatado}
Forma de Pagamento: ${dados.formaPagamento}

${dados.observacoes ? `\nObservações: ${dados.observacoes}\n` : ''}

${'-'.repeat(50)}

${config.cidade}, ${dataAtual}

Assinatura do Cliente: ____________________

${'='.repeat(50)}
Este documento é um comprovante de pagamento
${'='.repeat(50)}
    `;
  };

  // ============================================
  // GERAR E COMPARTILHAR
  // ============================================

  const gerarRecibo = () => {
    if (!dadosRecibo.clienteNome.trim()) {
      Alert.alert('Atenção', 'Digite o nome do cliente!');
      return;
    }
    if (!dadosRecibo.equipamento.trim()) {
      Alert.alert('Atenção', 'Digite o equipamento!');
      return;
    }
    if (!dadosRecibo.descricao.trim()) {
      Alert.alert('Atenção', 'Digite a descrição do serviço!');
      return;
    }
    if (dadosRecibo.valor <= 0) {
      Alert.alert('Atenção', 'Digite um valor válido!');
      return;
    }

    const novoNumero = ultimoNumeroRecibo + 1;
    const novoRecibo: ReciboGerado = {
      id: Date.now().toString(),
      numero: novoNumero,
      dados: { ...dadosRecibo },
      configEmpresa: { ...configEmpresa },
      data: new Date().toISOString()
    };

    setReciboGerado(novoRecibo);
    setUltimoNumeroRecibo(novoNumero);
    salvarUltimoNumeroRecibo(novoNumero);
    
    setModalPreviewVisivel(true);
  };

  const compartilharRecibo = async () => {
    if (!reciboGerado) return;
    
    const textoRecibo = gerarTextoRecibo(reciboGerado.dados, reciboGerado.configEmpresa, reciboGerado.numero);
    
    try {
      await Share.share({
        message: textoRecibo,
        title: `Recibo ${String(reciboGerado.numero).padStart(6, '0')}`
      });
    } catch (error) {
      console.error('Erro ao compartilhar:', error);
      Alert.alert('Erro', 'Não foi possível compartilhar o recibo');
    }
  };

  // ============================================
  // RENDERIZAÇÃO
  // ============================================

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor="#f5f5f5" />
      <KeyboardAvoidingView 
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        <View style={styles.container}>
          
          {/* Header com botão voltar e configuração */}
          <View style={styles.header}>
            <TouchableOpacity onPress={() => router.back()} style={styles.botaoVoltar}>
              <Text style={styles.botaoVoltarTexto}>←</Text>
            </TouchableOpacity>
            
            <Text style={styles.titulo}>Recibo</Text>
            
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
                value={dadosRecibo.clienteNome}
                onChangeText={(text) => setDadosRecibo(prev => ({ ...prev, clienteNome: text }))}
              />
              
              <TextInput
                style={styles.input}
                placeholder="(  ) 9 9999-9999"
                placeholderTextColor="#999"
                value={dadosRecibo.clienteTelefone}
                onChangeText={handleTelefoneChange}
                keyboardType="numeric"
                maxLength={15}
              />
              
              <TextInput
                style={styles.input}
                placeholder="E-mail (opcional)"
                placeholderTextColor="#999"
                value={dadosRecibo.clienteEmail}
                onChangeText={(text) => setDadosRecibo(prev => ({ ...prev, clienteEmail: text }))}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            {/* DADOS DO SERVIÇO */}
            <View style={styles.card}>
              <Text style={styles.cardTitulo}>🔧 Dados do Serviço</Text>
              
              <TextInput
                style={styles.input}
                placeholder="Equipamento *"
                placeholderTextColor="#999"
                value={dadosRecibo.equipamento}
                onChangeText={(text) => setDadosRecibo(prev => ({ ...prev, equipamento: text }))}
              />
              
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Descrição do Serviço *"
                placeholderTextColor="#999"
                value={dadosRecibo.descricao}
                onChangeText={(text) => setDadosRecibo(prev => ({ ...prev, descricao: text }))}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
              />
            </View>

            {/* VALOR E PAGAMENTO */}
            <View style={styles.card}>
              <Text style={styles.cardTitulo}>💰 Valor e Pagamento</Text>
              
              <TextInput
                style={styles.inputValor}
                placeholder="Valor (R$) *"
                placeholderTextColor="#999"
                value={formatMoney(dadosRecibo.valor)}
                onChangeText={handleValorChange}
                keyboardType="numeric"
              />
              
              <View style={styles.pagamentoContainer}>
                {FORMAS_PAGAMENTO.map((forma) => (
                  <TouchableOpacity
                    key={forma}
                    style={[
                      styles.opcaoPagamento,
                      dadosRecibo.formaPagamento === forma && styles.opcaoPagamentoAtiva
                    ]}
                    onPress={() => setDadosRecibo(prev => ({ ...prev, formaPagamento: forma }))}
                  >
                    <Text style={[
                      styles.opcaoPagamentoTexto,
                      dadosRecibo.formaPagamento === forma && styles.opcaoPagamentoTextoAtivo
                    ]}>
                      {forma}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Observações (opcional)"
                placeholderTextColor="#999"
                value={dadosRecibo.observacoes}
                onChangeText={(text) => setDadosRecibo(prev => ({ ...prev, observacoes: text }))}
                multiline
                numberOfLines={2}
              />
            </View>

            {/* BOTÕES DE AÇÃO */}
            <View style={styles.botoesContainer}>
              <TouchableOpacity style={styles.botaoLimpar} onPress={limparFormulario}>
                <Text style={styles.botaoLimparTexto}>🗑️ Limpar</Text>
              </TouchableOpacity>
              
              <TouchableOpacity style={styles.botaoGerar} onPress={gerarRecibo}>
                <Text style={styles.botaoGerarTexto}>👁️ Visualizar Recibo</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>

          {/* MODAL - CONFIGURAÇÕES DA EMPRESA */}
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
                  
                  <Text style={styles.labelConfig}>Motorícia / Registro</Text>
                  <TextInput
                    style={styles.inputConfig}
                    placeholder="Motorícia / Registro"
                    value={configEdit.motorEcia}
                    onChangeText={(text) => setConfigEdit(prev => ({ ...prev, motorEcia: text }))}
                  />
                </ScrollView>
                
                <TouchableOpacity style={styles.botaoSalvarConfig} onPress={salvarConfiguracoes}>
                  <Text style={styles.botaoSalvarConfigTexto}>Salvar Configurações</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>

          {/* MODAL - PREVIEW DO RECIBO */}
          <Modal
            visible={modalPreviewVisivel}
            animationType="slide"
            transparent={true}
            onRequestClose={() => setModalPreviewVisivel(false)}
          >
            <View style={styles.modalContainerPreview}>
              <View style={styles.modalContentPreview}>
                <View style={styles.modalHeaderPreview}>
                  <Text style={styles.modalTitulo}>Prévia do Recibo</Text>
                  <TouchableOpacity onPress={() => setModalPreviewVisivel(false)}>
                    <Text style={styles.modalFechar}>✗</Text>
                  </TouchableOpacity>
                </View>
                
                <ScrollView style={styles.previewScroll}>
                  <View style={styles.previewRecibo}>
                    <Text style={styles.previewEmpresa}>{configEmpresa.nomeOficina}</Text>
                    <Text style={styles.previewEmpresaInfo}>CNPJ: {configEmpresa.cnpj}</Text>
                    <Text style={styles.previewEmpresaInfo}>{configEmpresa.endereco} - {configEmpresa.cidade}</Text>
                    <Text style={styles.previewEmpresaInfo}>Tel: {configEmpresa.telefone} | Email: {configEmpresa.email}</Text>
                    <Text style={styles.previewEmpresaInfo}>Motorícia: {configEmpresa.motorEcia} | Resp: {configEmpresa.responsavel}</Text>
                    
                    <Text style={styles.previewNumero}>
                      RECIBO Nº {String(ultimoNumeroRecibo + 1).padStart(6, '0')}
                    </Text>
                    
                    <View style={styles.previewLinha}>
                      <Text style={styles.previewLabel}>Cliente:</Text>
                      <Text style={styles.previewValor}>{dadosRecibo.clienteNome}</Text>
                    </View>
                    
                    <View style={styles.previewLinha}>
                      <Text style={styles.previewLabel}>Telefone:</Text>
                      <Text style={styles.previewValor}>{dadosRecibo.clienteTelefone || 'Não informado'}</Text>
                    </View>
                    
                    <View style={styles.previewLinha}>
                      <Text style={styles.previewLabel}>Equipamento:</Text>
                      <Text style={styles.previewValor}>{dadosRecibo.equipamento}</Text>
                    </View>
                    
                    <View style={styles.previewLinha}>
                      <Text style={styles.previewLabel}>Serviço:</Text>
                      <Text style={styles.previewValor}>{dadosRecibo.descricao}</Text>
                    </View>
                    
                    <View style={styles.previewLinhaValor}>
                      <Text style={styles.previewLabel}>Valor:</Text>
                      <Text style={styles.previewValorDestaque}>{formatMoney(dadosRecibo.valor)}</Text>
                    </View>
                    
                    <View style={styles.previewLinha}>
                      <Text style={styles.previewLabel}>Pagamento:</Text>
                      <Text style={styles.previewValor}>{dadosRecibo.formaPagamento}</Text>
                    </View>
                    
                    {dadosRecibo.observacoes ? (
                      <View style={styles.previewObservacao}>
                        <Text style={styles.previewLabel}>Observações:</Text>
                        <Text style={styles.previewValor}>{dadosRecibo.observacoes}</Text>
                      </View>
                    ) : null}
                    
                    <View style={styles.previewAssinatura}>
                      <Text>{configEmpresa.cidade}, {new Date().toLocaleDateString('pt-BR')}</Text>
                      <View style={styles.previewLinhaAssinatura} />
                      <Text style={styles.previewAssinaturaTexto}>Assinatura do Cliente</Text>
                    </View>
                  </View>
                </ScrollView>
                
                <View style={styles.botoesPreview}>
                  <TouchableOpacity style={styles.botaoCompartilhar} onPress={compartilharRecibo}>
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
    color: '#20c997',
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
    height: 80,
    textAlignVertical: 'top',
  },
  pagamentoContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  opcaoPagamento: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#e9ecef',
  },
  opcaoPagamentoAtiva: {
    backgroundColor: '#28a745',
  },
  opcaoPagamentoTexto: {
    fontSize: 12,
    color: '#666',
  },
  opcaoPagamentoTextoAtivo: {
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
    backgroundColor: '#20c997',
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
  previewRecibo: {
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
  previewLinha: {
    marginBottom: 10,
  },
  previewLinhaValor: {
    marginVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#eee',
    paddingTop: 10,
  },
  previewLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#666',
  },
  previewValor: {
    fontSize: 14,
    color: '#333',
    marginTop: 2,
  },
  previewValorDestaque: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#28a745',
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
    backgroundColor: '#20c997',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  botaoPreviewTexto: {
    color: 'white',
    fontWeight: 'bold',
  },
});